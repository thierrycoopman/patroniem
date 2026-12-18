import { personTypes } from '../blocks.ts'
import type { Block, Person, Site, Source, Story, Tree } from '../model.ts'
import { isValidMediaKey, safeImageUrl, safeMediaKey } from './urls.ts'
import { isPublished } from './visibility.ts'

const visible = (person: Person) =>
  person.status === 'deceased' && person.private === false && person.withdrawn !== true
const mediaUrl = (key: string) => '/api/media/' + key
const imageKey = (image: string) => (image.startsWith('/api/media/') ? image : image.toLowerCase())

function recordsById<T extends { id: string }>(records: T[]) {
  return new Map(records.map((record) => [record.id, record]))
}

function sourceImages(source: Source) {
  return [
    safeImageUrl(source.image),
    ...(source.files ?? []).flatMap(({ view, original }) => [
      isValidMediaKey(view) ? mediaUrl(view) : undefined,
      isValidMediaKey(original) ? mediaUrl(original) : undefined,
    ]),
  ]
}

function visiblePeople(tree: Tree, currentPeople: Map<string, Person>) {
  const people = tree.people.filter((entry) => {
    const draft = currentPeople.get(entry.id)
    return visible(entry) && draft !== undefined && visible(draft)
  })
  return { people, ids: new Set(people.map(({ id }) => id)) }
}

function taintedMediaAndRecords(
  tree: Tree,
  current: Tree,
  ids: Set<string>,
  currentPeople: Map<string, Person>,
  currentSources: Map<string, Source>,
  currentStories: Map<string, Story>,
) {
  const blockedSources = new Set<string>()
  const blockedImages = new Set<string>()
  const hideImage = (image: string | undefined) => {
    if (image) blockedImages.add(imageKey(image))
  }
  for (const group of [tree.people, current.people]) {
    for (const person of group) {
      if (ids.has(person.id)) continue
      hideImage(safeImageUrl(person.photo))
      for (const event of person.events) if (event.sourceId) blockedSources.add(event.sourceId)
    }
  }
  for (const person of tree.people) {
    if (!ids.has(person.id)) continue
    const draft = currentPeople.get(person.id)!
    if (person.photo !== draft.photo) hideImage(safeImageUrl(person.photo))
  }

  const sourceRestricted = (source: Source) =>
    source.withdrawn === true ||
    blockedSources.has(source.id) ||
    !source.participants.every(({ personId }) => ids.has(personId))
  for (const source of current.sources) {
    if (sourceRestricted(source)) sourceImages(source).forEach(hideImage)
  }
  for (const source of tree.sources) {
    const draft = currentSources.get(source.id)
    if (!draft || sourceRestricted(source) || sourceRestricted(draft)) {
      blockedSources.add(source.id)
      sourceImages(source).forEach(hideImage)
      continue
    }
    const views = new Set(draft.files?.map(({ view }) => view))
    if (source.image !== draft.image) hideImage(safeImageUrl(source.image))
    for (const { view } of source.files ?? [])
      if (isValidMediaKey(view) && !views.has(view)) hideImage(mediaUrl(view))
  }
  // An original can double as its own published view, such as a PDF.
  for (const group of [tree.sources, current.sources]) {
    for (const source of group) {
      for (const { original, view } of source.files ?? [])
        if (original !== view && isValidMediaKey(original)) hideImage(mediaUrl(original))
    }
  }

  const storyRestricted = (story: Story) =>
    story.withdrawn === true || !story.people.every((id) => ids.has(id))
  for (const story of current.stories) if (storyRestricted(story)) hideImage(safeImageUrl(story.image))
  const stories = tree.stories.filter((story) => {
    const draft = currentStories.get(story.id)
    const restricted = !draft || storyRestricted(story) || storyRestricted(draft)
    if (restricted || story.image !== draft.image) hideImage(safeImageUrl(story.image))
    return !restricted && isPublished(story)
  })

  const allowedImage = (image: string | undefined) => {
    const url = safeImageUrl(image)
    return url && !blockedImages.has(imageKey(url)) ? url : undefined
  }
  return { blockedSources, blockedImages, stories, allowedImage }
}

function projectSource(
  source: Source,
  currentSource: Source | undefined,
  collectionIds: Set<string>,
  blockedImages: Set<string>,
  allowedImage: (image: string | undefined) => string | undefined,
): Source {
  const currentViews = new Set(currentSource?.files?.map(({ view }) => view))
  const files = source.files
    ?.filter(
      ({ view }) => isValidMediaKey(view) && currentViews.has(view) && !blockedImages.has(mediaUrl(view)),
    )
    .map(({ view, caption }) => ({ view, caption }))
  const cover = files?.find(({ view }) => !view.endsWith('.pdf'))
  return {
    id: source.id,
    title: source.title,
    date: source.date,
    place: source.place,
    citation: source.citation,
    text: source.text,
    participants: source.participants.map(({ personId, role }) => ({ personId, role })),
    approved: true,
    collectionId:
      source.collectionId && collectionIds.has(source.collectionId) ? source.collectionId : undefined,
    files,
    image: cover ? mediaUrl(cover.view) : source.files?.length ? undefined : allowedImage(source.image),
  }
}

function projectStory(
  story: Story,
  storyIds: Set<string>,
  sourceIds: Set<string>,
  branchIds: Set<string>,
  allowedImage: (image: string | undefined) => string | undefined,
): Story {
  return {
    id: story.id,
    title: story.title,
    text: story.text,
    format: story.format,
    date: story.date,
    category: story.category,
    approved: true,
    image: allowedImage(story.image),
    people: story.people.slice(),
    placements: story.placements?.flatMap((entry): NonNullable<Story['placements']> => {
      const { after, ref } = entry
      if (entry.type === 'story') return storyIds.has(ref) ? [{ after, type: 'story', ref }] : []
      if (!sourceIds.has(ref) || (entry.detail && !sourceIds.has(entry.detail))) return []
      return [{ after, type: 'source', ref, detail: entry.detail }]
    }),
    relatedSources: story.relatedSources?.filter(
      (id) =>
        sourceIds.has(id) &&
        !story.placements?.some((p) => p.type === 'source' && (p.ref === id || p.detail === id)),
    ),
    branches: story.branches?.filter((id) => branchIds.has(id)),
  }
}

function reachablePages(pages: Site['pages'], allowed: (block: Block) => boolean) {
  const links = new Map<string, string[]>()
  const keep = new Set<string>()
  const pending: string[] = []
  for (const { id, blocks } of pages) {
    if (blocks.some((block) => block.type !== 'page' && allowed(block))) pending.push(id)
    for (const block of blocks) {
      if (block.type !== 'page') continue
      const parents = links.get(block.ref)
      if (parents) parents.push(id)
      else links.set(block.ref, [id])
    }
  }
  for (let cursor = 0; cursor < pending.length; cursor++) {
    const id = pending[cursor]
    if (keep.has(id)) continue
    keep.add(id)
    for (const parent of links.get(id) ?? []) pending.push(parent)
  }
  return keep
}

const generalBlocks = new Set([
  'text',
  'quote',
  'branches',
  'statistics',
  'latest',
  'search',
  'places',
  'names',
])
const navigation = new Set([
  'home',
  'branches',
  'people',
  'places',
  'page',
  'collections',
  'search',
  'statistics',
])

// The live revision supplies content. The draft can withdraw permission to display it.
export function project(tree: Tree, current: Tree = tree): Tree {
  const currentPeople = recordsById(current.people)
  const currentSources = recordsById(current.sources)
  const currentStories = recordsById(current.stories)
  const { people, ids } = visiblePeople(tree, currentPeople)
  const { blockedSources, blockedImages, stories, allowedImage } = taintedMediaAndRecords(
    tree,
    current,
    ids,
    currentPeople,
    currentSources,
    currentStories,
  )

  const branchMembers = new Set(people.flatMap(({ branches }) => branches ?? []))
  const branches = tree.site.branches
    ?.filter(({ id }) => branchMembers.has(id))
    .map((branch) => ({
      id: branch.id,
      title: branch.title,
      place: branch.place,
      description: branch.description,
      root: branch.root && ids.has(branch.root) ? branch.root : undefined,
    }))
  const branchIds = new Set(branches?.map(({ id }) => id))
  const collections = tree.site.collections.map(({ id, title, layout }) => ({ id, title, layout }))
  const collectionIds = new Set(collections.map(({ id }) => id))
  const sources = tree.sources
    .filter((source) => isPublished(source) && !blockedSources.has(source.id))
    .map((source) =>
      projectSource(source, currentSources.get(source.id), collectionIds, blockedImages, allowedImage),
    )
  const sourceIds = new Set(sources.map(({ id }) => id))
  const storyIds = new Set(stories.map(({ id }) => id))
  const blockTargets = new Map<string, Set<string>>([
    ['story', storyIds],
    ['source', sourceIds],
    ['collection', collectionIds],
    ['branch', branchIds],
    ...personTypes.map((type) => [type, ids] as const),
  ])
  const nonPageAllowed = ({ type, ref }: Block) => blockTargets.get(type)?.has(ref) ?? generalBlocks.has(type)
  const pageIds = reachablePages(tree.site.pages, nonPageAllowed)
  const keepBlocks = (blocks: Block[]) =>
    blocks
      .filter((block) => (block.type === 'page' ? pageIds.has(block.ref) : nonPageAllowed(block)))
      .map(({ type, ref }) => ({ type, ref }))

  const site = tree.site
  const showPortraits = site.charts.showPortraits === true && current.site.charts.showPortraits === true
  return {
    site: {
      version: site.version,
      title: site.title,
      brand: site.brand,
      introduction: site.introduction,
      theme: site.theme,
      language: site.language,
      navigation: site.navigation.filter((item) =>
        item.startsWith('page:') ? pageIds.has(item.slice(5)) : navigation.has(item),
      ),
      home: site.home.flatMap<Site['home'][number]>((widget) => {
        if (widget.type === 'search') return [{ type: widget.type, heading: widget.heading }]
        return collectionIds.has(widget.collection)
          ? [{ type: widget.type, collection: widget.collection }]
          : []
      }),
      charts: {
        initialGenerations: site.charts.initialGenerations,
        mobile: site.charts.mobile,
        showPortraits,
      },
      collections,
      branches,
      highlights: site.highlights && keepBlocks(site.highlights),
      pages: site.pages
        .filter(({ id }) => pageIds.has(id))
        .map((page) => ({
          id: page.id,
          title: page.title,
          introduction: page.introduction,
          blocks: keepBlocks(page.blocks),
        })),
    },
    sources,
    stories: stories.map((story) => projectStory(story, storyIds, sourceIds, branchIds, allowedImage)),
    people: people.map((person) => ({
      id: person.id,
      first: person.first,
      last: person.last,
      birth: person.birth,
      death: person.death,
      sex: person.sex,
      birthPlace: person.birthPlace,
      deathPlace: person.deathPlace,
      aliases: person.aliases?.slice(),
      occupation: person.occupation,
      bio: person.bio,
      status: person.status,
      private: false,
      photo: showPortraits ? allowedImage(person.photo) : undefined,
      partners: person.partners.filter((id) => ids.has(id)),
      branches: person.branches?.filter((id) => branchIds.has(id)),
      parents: person.parents.filter((id) => ids.has(id)),
      events: person.events
        .filter((event) => !event.sourceId || sourceIds.has(event.sourceId))
        .map(({ type, date, place, sourceId, description }) => ({
          type,
          date,
          place,
          sourceId,
          description,
        })),
    })),
  }
}

export function publicMediaKeys(projected: Tree): Set<string> {
  const keys = new Set<string>()
  for (const url of [
    ...projected.people.map(({ photo }) => photo),
    ...projected.stories.map(({ image }) => image),
    ...projected.sources.map(({ image }) => image),
  ]) {
    const key = safeMediaKey(url)
    if (key) keys.add(key)
  }
  for (const source of projected.sources) {
    for (const { view } of source.files ?? []) if (isValidMediaKey(view)) keys.add(view)
  }
  return keys
}
