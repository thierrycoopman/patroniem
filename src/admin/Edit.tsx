export { ancestryCycle } from '../shared/validate'

import { articleFile, readArticle } from './articleFile'
import { downloadText } from './config'
import { Files, Related } from './Editorial'
import { Picture } from './Picture'
import { lazy, useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Person, Source, Story, Tree } from '../model'
import { ancestryCycle } from '../shared/validate'
import { withdrawalText } from '../locales/nl/index.ts'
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

function Withdrawal({
  withdrawn,
  busy,
  onWithdraw,
}: {
  withdrawn?: boolean
  busy: boolean
  onWithdraw: () => Promise<void>
}) {
  if (withdrawn) return <p role="status">{withdrawalText.status}</p>
  return (
    <button
      type="button"
      className="btn"
      disabled={busy}
      onClick={() => {
        if (window.confirm(withdrawalText.confirm)) void onWithdraw()
      }}
    >
      {withdrawalText.action}
    </button>
  )
}

export function PersonEditor({ tree, save, busy, cancel, current }: EditorProps & { current?: Person }) {
  const [person, setPerson] = useState<Person>(current ?? newPerson)
  const [children, setChildren] = useState(() =>
    tree.people.filter((p) => p.parents.includes(person.id)).map((p) => p.id),
  )
  const [error, setError] = useState('')
  const patch = (change: Partial<Person>) => setPerson({ ...person, ...change })
  const patchEvent = (index: number, change: Partial<Person['events'][number]>) => {
    patch({ events: person.events.map((event, i) => (i === index ? { ...event, ...change } : event)) })
  }
  async function submit() {
    if (!person.first.trim() && !person.last.trim()) return setError('Vul een voornaam of familienaam in.')
    if (person.status === 'living' && person.death)
      return setError('Controleer de overlijdensdatum van deze levende persoon.')
    if (person.partners.some((id) => children.includes(id) || person.parents.includes(id)))
      return setError('Een partner kan hier geen ouder of kind van dezelfde persoon zijn.')
    const people = tree.people.map((p) => {
      if (p.id === person.id) return person
      const partners = updateLink(p.partners, person.id, person.partners.includes(p.id))
      const parents = updateLink(p.parents, person.id, children.includes(p.id))
      return partners === p.partners && parents === p.parents ? p : { ...p, partners, parents }
    })
    if (!current) people.unshift(person)
    if (ancestryCycle(people))
      return setError('Deze koppeling maakt iemand tot zijn eigen voorouder. Controleer de gezinsleden.')
    if (await save({ ...tree, people }, individualName(person) + (current ? ' aangepast' : ' toegevoegd')))
      cancel()
  }

  return (
    <form
      className="ad-form"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <h2>{current ? individualName(current) : 'Persoon toevoegen'}</h2>
      {!!tree.site.branches?.length && (
        <details>
          <summary>Familietakken ({person.branches?.length ?? 0})</summary>
          {tree.site.branches.map((b) => (
            <label key={b.id} className="ad-check">
              <input
                type="checkbox"
                checked={person.branches?.includes(b.id) ?? false}
                onChange={(e) =>
                  patch({ branches: updateLink(person.branches ?? [], b.id, e.target.checked) })
                }
              />
              {b.title} · {b.place}
            </label>
          ))}
        </details>
      )}
      <div className="ad-grid">
        <Field label="Voornamen" value={person.first} onChange={(first) => patch({ first })} />
        <Field label="Familienaam" value={person.last} onChange={(last) => patch({ last })} />
        <label className="ad-field">
          Geslacht
          <select value={person.sex} onChange={(e) => patch({ sex: e.target.value as Person['sex'] })}>
            <option value="U">Onbekend</option>
            <option value="F">Vrouw</option>
            <option value="M">Man</option>
          </select>
        </label>
        <Field label="Beroep" value={person.occupation} onChange={(occupation) => patch({ occupation })} />
        <Field label="Geboortedatum" value={person.birth} onChange={(birth) => patch({ birth })} />
        <Field
          label="Geboorteplaats"
          value={person.birthPlace}
          onChange={(birthPlace) => patch({ birthPlace })}
        />
        <Field label="Overlijdensdatum" value={person.death} onChange={(death) => patch({ death })} />
        <Field
          label="Overlijdensplaats"
          value={person.deathPlace}
          onChange={(deathPlace) => patch({ deathPlace })}
        />
      </div>
      <Field
        label="Andere namen"
        hint="Scheid namen met een komma."
        value={person.aliases?.join(',')}
        onChange={(value) => patch({ aliases: value.split(',') })}
      />
      <Picture value={person.photo} change={(photo) => patch({ photo, private: true })} />
      <Field label="Levensverhaal" rows={4} value={person.bio} onChange={(bio) => patch({ bio })} />
      <fieldset>
        <legend>Gezin</legend>
        <PeoplePicker
          title="Ouders"
          selected={person.parents}
          exclude={[person.id]}
          people={tree.people}
          change={(parents) => patch({ parents })}
        />
        <PeoplePicker
          title="Partners"
          selected={person.partners}
          exclude={[person.id]}
          people={tree.people}
          change={(partners) => patch({ partners })}
        />
        <PeoplePicker
          title="Kinderen"
          selected={children}
          exclude={[person.id]}
          people={tree.people}
          change={setChildren}
        />
      </fieldset>
      <fieldset>
        <legend>Gebeurtenissen en bronnen</legend>
        {person.events.map((event, i) => (
          <div key={i} className="ad-event">
            <div className="ad-grid">
              <Field
                label="Gebeurtenis"
                value={event.type}
                required
                onChange={(type) => patchEvent(i, { type })}
              />
              <Field label="Datum" value={event.date} onChange={(date) => patchEvent(i, { date })} />
              <Field label="Plaats" value={event.place} onChange={(place) => patchEvent(i, { place })} />
              <label className="ad-field">
                Bron
                <select
                  value={event.sourceId ?? ''}
                  onChange={(e) => patchEvent(i, { sourceId: e.target.value || undefined })}
                >
                  <option value="">Nog geen bron</option>
                  {tree.sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Field
              label="Toelichting"
              value={event.description}
              onChange={(description) => patchEvent(i, { description })}
            />
            <button
              type="button"
              className="ad-link"
              onClick={() => patch({ events: person.events.filter((_, n) => n !== i) })}
            >
              <Trash2 size={16} /> Gebeurtenis weghalen
            </button>
          </div>
        ))}
        <button
          className="btn"
          type="button"
          onClick={() => patch({ events: [...person.events, { type: '', date: '', place: '' }] })}
        >
          <Plus size={17} /> Gebeurtenis toevoegen
        </button>
      </fieldset>
      <fieldset>
        <legend>Privacy</legend>
        <label className="ad-field">
          Levensstatus
          <select
            value={person.status}
            onChange={(e) => patch({ status: e.target.value as Person['status'], private: true })}
          >
            <option value="living">In leven</option>
            <option value="unknown">Onbekend</option>
            <option value="deceased">Overleden</option>
          </select>
        </label>
        <label className="ad-check">
          <input
            type="checkbox"
            disabled={person.status !== 'deceased' || person.withdrawn}
            checked={showable(person)}
            onChange={(e) => patch({ private: !e.target.checked })}
          />
          Overlijden en gegevens gecontroleerd, tonen bij de volgende publicatie
        </label>
        <small>Levende personen en personen met een onbekende levensstatus blijven privé.</small>
        {current && (
          <Withdrawal
            withdrawn={person.withdrawn}
            busy={busy}
            onWithdraw={async () => {
              const people = tree.people.map((item) =>
                item.id === current.id ? { ...item, withdrawn: true } : item,
              )
              if (await save({ ...tree, people }, withdrawalText.status))
                setPerson((previous) => ({ ...previous, withdrawn: true }))
            }}
          />
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <FormActions busy={busy} cancel={cancel} />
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
      setStatus('Tijdelijk bewaard in dit tabblad. Kies Concept opslaan om uw werk te bewaren.')
    } catch {
      setStatus('Automatisch bewaren lukt niet. Kies Concept opslaan.')
    }
  }, [record, dirty, recovery, storageKey])
  function clearDraft() {
    try {
      sessionStorage.removeItem(storageKey)
    } catch {
      // Saving the draft remains possible when session storage is disabled.
    }
  }
  const ids = 'participants' in record ? record.participants.map((p) => p.personId) : record.people
  const restricted = ids.some((id) => !tree.people.find((p) => p.id === id && showable(p)))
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
    if (await save(updated, record.title + (current ? ' aangepast' : ' toegevoegd'))) {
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
      <h2>{current?.title ?? (kind === 'stories' ? 'Verhaal schrijven' : 'Bron toevoegen')}</h2>
      {recovery && (
        <div className="ad-note">
          In dit tabblad staat een eerdere bewerking. Controleer de inhoud voor u opslaat.
          <button
            type="button"
            className="btn"
            onClick={() => {
              setRecord({ ...JSON.parse(recovery), withdrawn: current?.withdrawn })
              setDirty(true)
              setRecovery(null)
            }}
          >
            Verder schrijven
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              clearDraft()
              setRecovery(null)
            }}
          >
            Eerdere bewerking vergeten
          </button>
        </div>
      )}
      <fieldset disabled={loading || !!recovery} className="ad-content">
        <Field label="Titel" value={record.title} required onChange={(title) => patch({ title })} />
        {('people' in record || record.image) && (
          <Picture value={record.image} change={(image) => patch({ image })} />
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
              Verzameling
              <select
                value={record.collectionId ?? ''}
                onChange={(e) => patch({ collectionId: e.target.value || undefined })}
              >
                <option value="">Automatisch kiezen</option>
                {tree.site.collections.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="ad-grid">
              <Field label="Datum" value={record.date} onChange={(date) => patch({ date })} />
              <Field label="Plaats" value={record.place} onChange={(place) => patch({ place })} />
            </div>
            <Field
              label="Bronvermelding"
              value={record.citation}
              onChange={(citation) => patch({ citation })}
            />
          </>
        )}
        {'people' in record ? (
          <>
            <Writer key={record.id + String(!!recovery) + loadCount} story={record} change={patch} />
            <details>
              <summary>Artikel als Markdown-bestand</summary>
              <p>
                Tekst, titel en koppelingen worden meegenomen. De afbeelding en goedkeuring blijven apart.
              </p>
              <button
                type="button"
                className="btn"
                onClick={() => downloadText('artikel.md', articleFile(record))}
              >
                Artikel downloaden
              </button>
              <label className="ad-field">
                Artikel uit bestand overnemen
                <input
                  type="file"
                  accept=".md"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    try {
                      if (file.size > 500000) throw Error('Kies een artikel van maximaal 500 kB.')
                      const article = readArticle(await file.text(), tree)
                      if (
                        (record.title || record.text) &&
                        !confirm('Huidige titel, tekst en koppelingen vervangen door die van dit artikel?')
                      )
                        return
                      patch(article)
                      loaded((v) => v + 1)
                      fileFailed('')
                    } catch (e) {
                      fileFailed(e instanceof Error ? e.message : 'Dit artikel kan niet worden geopend.')
                    }
                  }}
                />
              </label>
              {fileError && <p role="alert">{fileError}</p>}
            </details>
            <Related tree={tree} story={record} change={patch} />
          </>
        ) : (
          <Field label="Transcriptie" rows={9} value={record.text} onChange={(text) => patch({ text })} />
        )}
        <PeoplePicker
          title="Betrokken personen"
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
                label={'Rol van ' + (person ? individualName(person) : p.personId)}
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
          <p className="ad-note">Dit stuk blijft privé zolang er beschermde personen aan gekoppeld zijn.</p>
        )}
        <label className="ad-check">
          <input
            type="checkbox"
            disabled={restricted || record.withdrawn}
            checked={record.approved && !restricted && !record.withdrawn}
            onChange={(e) => setRecord({ ...record, approved: e.target.checked })}
          />
          Tekst, afbeeldingen en rechten gecontroleerd voor publicatie
        </label>
        {current && (
          <Withdrawal
            withdrawn={record.withdrawn}
            busy={busy}
            onWithdraw={async () => {
              const updated =
                'participants' in current
                  ? {
                      ...tree,
                      sources: tree.sources.map((item) =>
                        item.id === current.id ? { ...item, withdrawn: true } : item,
                      ),
                    }
                  : {
                      ...tree,
                      stories: tree.stories.map((item) =>
                        item.id === current.id ? { ...item, withdrawn: true } : item,
                      ),
                    }
              if (await save(updated, withdrawalText.status))
                setRecord((previous) => ({ ...previous, withdrawn: true }))
            }}
          />
        )}
      </fieldset>
      <small>{status}</small>
      <FormActions
        busy={busy || loading || !!recovery}
        cancel={() => {
          if (!dirty || confirm('Uw bewerking in dit tabblad weggooien?')) {
            if (!recovery) clearDraft()
            cancel()
          }
        }}
      />
    </form>
  )
}
