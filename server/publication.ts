import type { Tree, Person } from '../src/model.ts'

function visible(person: Person) {
  return person.status === 'deceased' && person.private === false
}

// A restriction in the current draft applies even while an older version is live.
export function project(tree: Tree, current: Tree = tree): Tree {
  const permitted = new Set(current.people.filter(visible).map((p) => p.id))
  const people = tree.people.filter((p) => visible(p) && permitted.has(p.id))
  const ids = new Set(people.map((p) => p.id))
  const approvedSources = new Set(
    current.sources
      .filter((s) => s.approved && s.participants.every((x) => ids.has(x.personId)))
      .map((s) => s.id),
  )
  const sources = tree.sources.filter(
    (s) => s.approved && approvedSources.has(s.id) && s.participants.every((x) => ids.has(x.personId)),
  )
  const sourceIds = new Set(sources.map((s) => s.id))
  const approvedStories = new Set(
    current.stories.filter((s) => s.approved && s.people.every((id) => ids.has(id))).map((s) => s.id),
  )
  const stories = tree.stories.filter(
    (s) => s.approved && approvedStories.has(s.id) && s.people.every((id) => ids.has(id)),
  )
  const storyIds = new Set(stories.map((s) => s.id))
  const site = {
    ...tree.site,
    branches: tree.site.branches?.map(({ root, ...branch }) => ({
      ...branch,
      root: root && ids.has(root) ? root : undefined,
    })),
    pages: tree.site.pages.map((page) => ({
      ...page,
      blocks: page.blocks.filter((block) => block.type !== 'story' || storyIds.has(block.ref)),
    })),
  }
  return {
    site,
    sources,
    stories,
    people: people.map((p) => ({
      id: p.id,
      first: p.first,
      last: p.last,
      birth: p.birth,
      death: p.death,
      sex: p.sex,
      birthPlace: p.birthPlace,
      deathPlace: p.deathPlace,
      aliases: p.aliases,
      occupation: p.occupation,
      bio: p.bio,
      status: p.status,
      private: false,
      photo: site.charts.showPortraits ? p.photo : undefined,
      partners: p.partners.filter((id) => ids.has(id)),
      branches: p.branches?.filter((id) => site.branches?.some((b) => b.id === id)),
      parents: p.parents.filter((id) => ids.has(id)),
      events: p.events.filter((e) => !e.sourceId || sourceIds.has(e.sourceId)),
    })),
  }
}
