import { articleFile, readArticle } from './articleFile'
import { downloadText } from './config'
import { Files, Related } from './Editorial'
import { Picture } from './Picture'
import { lazy, useEffect, useRef, useState } from 'react'
import { LockKeyhole, Plus, Trash2 } from 'lucide-react'
import { t } from '../locale/index.ts'
import type { Person, Source, Story, Tree } from '../model'
import { Field, FormActions, individualName, PeoplePicker, showable, uniqueId, type Save } from './fields'

const Writer = lazy(() => import('./Writer'))

interface EditorProps {
  tree: Tree
  save: Save
  busy: boolean
  cancel: () => void
}

function newPerson(): Person {
  return {
    id: uniqueId(),
    first: '',
    last: '',
    birth: '',
    birthPlace: '',
    death: '',
    deathPlace: '',
    sex: 'U',
    parents: [],
    partners: [],
    private: true,
    status: 'unknown',
    events: [],
  }
}

function updateLink(ids: string[], id: string, linked: boolean) {
  if (ids.includes(id) === linked) return ids
  return linked ? [...ids, id] : ids.filter((value) => value !== id)
}

export function ancestryCycle(people: Person[]) {
  const ancestry = new Map(people.map((person) => [person.id, person.parents]))
  const visited = new Set<string>()
  const checking = new Set<string>()
  function visit(id: string): boolean {
    if (checking.has(id)) return true
    if (visited.has(id)) return false
    checking.add(id)
    if (ancestry.get(id)?.some(visit)) return true
    checking.delete(id)
    visited.add(id)
    return false
  }
  return people.some((person) => visit(person.id))
}

export function PersonEditor({ tree, save, busy, cancel, current }: EditorProps & { current?: Person }) {
  const [person, setPerson] = useState<Person>(current ?? newPerson)
  const [children, setChildren] = useState(() =>
    tree.people.filter((p) => p.parents.includes(person.id)).map((p) => p.id),
  )
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  const [hidden, setHidden] = useState('')
  const patch = (change: Partial<Person>) => {
    setDirty(true)
    setPerson({ ...person, ...change })
  }
  // A new photo or life status needs a fresh look before visitors may see the person.
  const protect = (change: Partial<Person>, reason: string) => {
    if (showable(person)) setHidden(reason)
    patch({ ...change, private: true })
  }
  const patchEvent = (index: number, change: Partial<Person['events'][number]>) => {
    patch({ events: person.events.map((event, i) => (i === index ? { ...event, ...change } : event)) })
  }
  const form = useRef<HTMLFormElement>(null)
  const nameless = !person.first.trim() && !person.last.trim()
  const unnamed = nameless && error === t.admin.person.nameRequired
  async function submit() {
    if (nameless) {
      setError(t.admin.person.nameRequired)
      // Take the reader to the field that needs attention.
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus())
      return
    }
    if (person.status === 'living' && person.death) return setError(t.admin.person.livingWithDeath)
    if (person.partners.some((id) => children.includes(id) || person.parents.includes(id)))
      return setError(t.admin.person.partnerIsRelative)
    const people = tree.people.map((p) => {
      if (p.id === person.id) return person
      const partners = updateLink(p.partners, person.id, person.partners.includes(p.id))
      const parents = updateLink(p.parents, person.id, children.includes(p.id))
      return partners === p.partners && parents === p.parents ? p : { ...p, partners, parents }
    })
    if (!current) people.unshift(person)
    if (ancestryCycle(people)) return setError(t.admin.person.ownAncestor)
    if (
      await save(
        { ...tree, people },
        (current ? t.admin.history.changed : t.admin.history.added)(individualName(person)),
      )
    )
      cancel()
  }

  return (
    <form
      ref={form}
      className="ad-form"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <h2>{current ? individualName(current) : t.admin.person.add}</h2>
      <p>{t.admin.person.intro}</p>
      <div className="ad-grid">
        <Field
          label={t.admin.person.firstNames}
          value={person.first}
          invalid={unnamed}
          onChange={(first) => patch({ first })}
        />
        <Field
          label={t.admin.person.lastName}
          value={person.last}
          invalid={unnamed}
          onChange={(last) => patch({ last })}
        />
        <label className="ad-field">
          {t.admin.person.sex}
          <select value={person.sex} onChange={(e) => patch({ sex: e.target.value as Person['sex'] })}>
            <option value="U">{t.admin.person.sexUnknown}</option>
            <option value="F">{t.admin.person.sexFemale}</option>
            <option value="M">{t.admin.person.sexMale}</option>
          </select>
        </label>
        <Field
          label={t.admin.person.occupation}
          value={person.occupation}
          onChange={(occupation) => patch({ occupation })}
        />
        <Field
          label={t.admin.person.birthDate}
          hint={t.common.dateHint}
          value={person.birth}
          onChange={(birth) => patch({ birth })}
        />
        <Field
          label={t.admin.person.birthPlace}
          hint={t.admin.person.birthPlaceHint}
          value={person.birthPlace}
          onChange={(birthPlace) => patch({ birthPlace })}
        />
        <Field label={t.admin.person.deathDate} value={person.death} onChange={(death) => patch({ death })} />
        <Field
          label={t.admin.person.deathPlace}
          value={person.deathPlace}
          onChange={(deathPlace) => patch({ deathPlace })}
        />
      </div>
      <Field
        label={t.admin.person.aliases}
        hint={t.admin.person.aliasesHint}
        value={person.aliases?.join(',')}
        onChange={(value) => patch({ aliases: value.split(',') })}
      />
      <Picture
        label={t.admin.person.photo}
        hint={t.admin.person.photoHint}
        value={person.photo}
        change={(photo) => protect({ photo }, t.admin.person.photoChanged)}
      />
      <Field
        label={t.admin.person.bio}
        hint={t.admin.person.bioHint}
        rows={4}
        value={person.bio}
        onChange={(bio) => patch({ bio })}
      />
      <fieldset>
        <legend>{t.admin.person.family}</legend>
        <p>{t.admin.person.familyIntro}</p>
        <PeoplePicker
          title={t.admin.person.parents}
          selected={person.parents}
          exclude={[person.id]}
          people={tree.people}
          change={(parents) => patch({ parents })}
        />
        <PeoplePicker
          title={t.admin.person.partners}
          hint={t.admin.person.partnersHint}
          selected={person.partners}
          exclude={[person.id]}
          people={tree.people}
          change={(partners) => patch({ partners })}
        />
        <PeoplePicker
          title={t.admin.person.children}
          selected={children}
          exclude={[person.id]}
          people={tree.people}
          change={(ids) => {
            setDirty(true)
            setChildren(ids)
          }}
        />
      </fieldset>
      <fieldset>
        <legend>{t.admin.person.events}</legend>
        <p>{t.admin.person.eventsIntro}</p>
        <datalist id="ad-event-types">
          {t.admin.person.eventTypes.map((type) => (
            <option key={type} value={type} />
          ))}
        </datalist>
        {person.events.map((event, i) => (
          <div key={i} className="ad-event">
            <div className="ad-grid">
              <Field
                label={t.admin.person.eventType}
                placeholder={t.admin.person.eventTypePlaceholder}
                list="ad-event-types"
                value={event.type}
                required
                onChange={(type) => patchEvent(i, { type })}
              />
              <Field
                label={t.admin.person.eventDate}
                value={event.date}
                onChange={(date) => patchEvent(i, { date })}
              />
              <Field
                label={t.admin.person.eventPlace}
                value={event.place}
                onChange={(place) => patchEvent(i, { place })}
              />
              <label className="ad-field">
                {t.admin.person.eventSource}
                <select
                  value={event.sourceId ?? ''}
                  onChange={(e) => patchEvent(i, { sourceId: e.target.value || undefined })}
                >
                  <option value="">{t.admin.person.eventNoSource}</option>
                  {tree.sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Field
              label={t.admin.person.eventNote}
              value={event.description}
              onChange={(description) => patchEvent(i, { description })}
            />
            <button
              type="button"
              className="ad-link"
              onClick={() => patch({ events: person.events.filter((_, n) => n !== i) })}
            >
              <Trash2 size={16} /> {t.admin.person.removeEvent}
            </button>
          </div>
        ))}
        <button
          className="btn"
          type="button"
          onClick={() => patch({ events: [...person.events, { type: '', date: '', place: '' }] })}
        >
          <Plus size={17} /> {t.admin.person.addEvent}
        </button>
      </fieldset>
      {!!tree.site.branches?.length && (
        <fieldset>
          <legend>{t.common.branches}</legend>
          <p>{t.admin.person.branchesIntro}</p>
          {tree.site.branches.map((b) => (
            <label key={b.id} className="ad-check">
              <input
                type="checkbox"
                checked={person.branches?.includes(b.id) ?? false}
                onChange={(e) =>
                  patch({ branches: updateLink(person.branches ?? [], b.id, e.target.checked) })
                }
              />
              {[b.title, b.place].filter(Boolean).join(' · ')}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend>{t.admin.person.visibility}</legend>
        <label className="ad-field">
          {t.admin.person.deceasedQuestion}
          <select
            value={person.status}
            onChange={(e) =>
              protect({ status: e.target.value as Person['status'] }, t.admin.person.statusChanged)
            }
          >
            <option value="deceased">{t.admin.person.deceased}</option>
            <option value="living">{t.admin.person.living}</option>
            <option value="unknown">{t.admin.person.statusUnknown}</option>
          </select>
        </label>
        {person.status === 'deceased' ? (
          <>
            <label className="ad-check">
              <input
                type="checkbox"
                checked={showable(person)}
                onChange={(e) => {
                  setHidden('')
                  patch({ private: !e.target.checked })
                }}
              />
              {t.admin.person.showCheck}
            </label>
            {hidden && !showable(person) && (
              <p className="ad-note">
                <LockKeyhole size={20} />
                {t.admin.person.hiddenAgain(hidden)}
              </p>
            )}
            <small>{showable(person) ? t.admin.person.willBeVisible : t.admin.person.onlyAdmins}</small>
          </>
        ) : (
          <p className="ad-note">
            <LockKeyhole size={20} />
            {t.admin.person.staysPrivate}
          </p>
        )}
      </fieldset>
      <FormActions
        busy={busy}
        error={error}
        cancel={() => {
          if (!dirty || confirm(t.common.discard)) cancel()
        }}
      />
    </form>
  )
}

export function ContentEditor({
  tree,
  save,
  busy,
  cancel,
  current,
  kind,
}: EditorProps & { current?: Source | Story; kind: 'stories' | 'sources' }) {
  const [fileError, fileFailed] = useState('')
  const [loadCount, loaded] = useState(0)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const storageKey = 'patroniem-draft-' + kind + '-' + (current?.id ?? 'nieuw')
  const [recovery, setRecovery] = useState(() => {
    try {
      return sessionStorage.getItem(storageKey)
    } catch {
      return null
    }
  })
  const [dirty, setDirty] = useState(false)
  const [record, setRecord] = useState<Source | Story>(() => {
    const base = { id: uniqueId(), title: '', text: '', approved: false }
    return (
      current ??
      (kind === 'stories'
        ? { ...base, people: [] }
        : { ...base, date: '', place: '', citation: '', participants: [] })
    )
  })
  useEffect(() => {
    if (!dirty || recovery) return
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ ...record, approved: false }))
      setStatus(t.admin.content.unsavedInTab)
    } catch {
      setStatus(t.admin.content.unsaved)
    }
  }, [record, dirty, recovery, storageKey])
  function clearDraft() {
    try {
      sessionStorage.removeItem(storageKey)
    } catch {}
  }
  const ids = 'participants' in record ? record.participants.map((p) => p.personId) : record.people
  const hiddenPeople = ids.flatMap((id) => {
    const person = tree.people.find((p) => p.id === id)
    return person && showable(person) ? [] : [person ? individualName(person) : t.admin.content.unknownPerson]
  })
  const restricted = hiddenPeople.length > 0
  const isStory = kind === 'stories'
  const patch = (change: Partial<Source & Story>) => {
    setDirty(true)
    setRecord((previous) => ({ ...previous, ...change, approved: false }))
  }
  async function submit() {
    const updated = { ...tree }
    if ('participants' in record) {
      updated.sources = [record, ...tree.sources.filter((r) => r.id !== record.id)]
    } else {
      updated.stories = [record, ...tree.stories.filter((r) => r.id !== record.id)]
    }
    if (await save(updated, (current ? t.admin.history.changed : t.admin.history.added)(record.title))) {
      clearDraft()
      cancel()
    }
  }

  return (
    <form
      className="ad-form"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <h2>{current?.title || (isStory ? t.admin.content.writeStory : t.admin.content.addSource)}</h2>
      {!current && !isStory && <p>{t.admin.content.sourceIntro}</p>}
      {recovery && (
        <div className="ad-note">
          <span>{t.admin.content.recovery}</span>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setRecord(JSON.parse(recovery))
              setDirty(true)
              setRecovery(null)
            }}
          >
            {t.admin.content.resume}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              clearDraft()
              setRecovery(null)
            }}
          >
            {t.admin.content.startOver}
          </button>
        </div>
      )}
      <fieldset disabled={loading || !!recovery} className="ad-content">
        <Field
          label={t.admin.content.title}
          placeholder={
            isStory ? t.admin.content.storyTitlePlaceholder : t.admin.content.sourceTitlePlaceholder
          }
          value={record.title}
          required
          onChange={(title) => patch({ title })}
        />
        {('people' in record || record.image) && (
          <Picture
            label={isStory ? t.admin.content.storyImage : t.admin.picture.label}
            value={record.image}
            change={(image) => patch({ image })}
          />
        )}
        {'participants' in record && (
          <Files
            files={record.files}
            loading={loading}
            setLoading={setLoading}
            change={(files) => patch({ files })}
          />
        )}
        {'participants' in record && (
          <>
            <label className="ad-field">
              {t.admin.content.collection}
              <select
                value={record.collectionId ?? ''}
                onChange={(e) => patch({ collectionId: e.target.value || undefined })}
              >
                <option value="">{t.admin.content.collectionAuto}</option>
                {tree.site.collections.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="ad-grid">
              <Field
                label={t.admin.content.documentDate}
                hint={t.common.dateHint}
                value={record.date}
                onChange={(date) => patch({ date })}
              />
              <Field
                label={t.admin.content.place}
                hint={t.admin.content.placeHint}
                value={record.place}
                onChange={(place) => patch({ place })}
              />
            </div>
            <Field
              label={t.admin.content.citation}
              hint={t.admin.content.citationHint}
              value={record.citation}
              onChange={(citation) => patch({ citation })}
            />
          </>
        )}
        {'people' in record ? (
          <>
            <Writer key={record.id + String(!!recovery) + loadCount} story={record} change={patch} />
            <details>
              <summary>{t.admin.content.fileSummary}</summary>
              <p>{t.admin.content.fileIntro}</p>
              <button
                type="button"
                className="btn"
                onClick={() => downloadText('artikel.md', articleFile(record))}
              >
                {t.admin.content.downloadStory}
              </button>
              <label className="ad-field">
                {t.admin.content.readStory}
                <input
                  type="file"
                  accept=".md"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    try {
                      if (file.size > 500000) throw Error(t.admin.content.fileTooLarge)
                      const article = readArticle(await file.text(), tree)
                      if ((record.title || record.text) && !confirm(t.admin.content.confirmReplace)) return
                      patch(article)
                      loaded((v) => v + 1)
                      fileFailed('')
                    } catch (e) {
                      fileFailed(e instanceof Error ? e.message : t.admin.content.fileUnreadable)
                    }
                  }}
                />
              </label>
              {fileError && <p role="alert">{fileError}</p>}
            </details>
            <Related tree={tree} story={record} change={patch} />
          </>
        ) : (
          <Field
            label={t.admin.content.transcription}
            hint={t.admin.content.transcriptionHint}
            rows={9}
            value={record.text}
            onChange={(text) => patch({ text })}
          />
        )}
        <PeoplePicker
          title={t.admin.content.people}
          hint={isStory ? t.admin.content.storyPeopleHint : t.admin.content.sourcePeopleHint}
          people={tree.people}
          selected={ids}
          change={(people) => {
            if ('participants' in record) {
              patch({
                participants: people.map(
                  (id) => record.participants.find((p) => p.personId === id) ?? { personId: id, role: '' },
                ),
              })
            } else patch({ people })
          }}
        />
        {'participants' in record &&
          record.participants.map((p, index) => {
            const person = tree.people.find((item) => item.id === p.personId)
            return (
              <Field
                key={p.personId}
                label={t.admin.content.roleOf(person ? individualName(person) : p.personId)}
                placeholder={index ? undefined : t.admin.content.rolePlaceholder}
                value={p.role}
                onChange={(role) =>
                  patch({
                    participants: record.participants.map((entry, i) =>
                      index === i ? { ...entry, role } : entry,
                    ),
                  })
                }
              />
            )
          })}
        {restricted && (
          <p className="ad-note">
            <LockKeyhole size={20} />
            <span>{t.admin.content.restricted(isStory, hiddenPeople)}</span>
          </p>
        )}
        <label className="ad-check">
          <input
            type="checkbox"
            disabled={restricted}
            checked={record.approved && !restricted}
            onChange={(e) => setRecord({ ...record, approved: e.target.checked })}
          />
          {t.admin.content.showCheck}
        </label>
        <small>{t.admin.content.showCheckHint}</small>
      </fieldset>
      <small role="status">{status}</small>
      <FormActions
        busy={busy || loading || !!recovery}
        cancel={() => {
          if (!dirty || confirm(t.common.discard)) {
            if (!recovery) clearDraft()
            cancel()
          }
        }}
      />
    </form>
  )
}
