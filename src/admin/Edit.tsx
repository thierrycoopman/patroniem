import { articleFile, readArticle } from './articleFile'
import { downloadText } from './config'
import { Files, Related } from './Editorial'
import { Picture } from './Picture'
import { lazy, useEffect, useState } from 'react'
import { LockKeyhole, Plus, Trash2 } from 'lucide-react'
import { nl } from '../nl'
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
  async function submit() {
    if (!person.first.trim() && !person.last.trim())
      return setError('Vul minstens een voornaam of een familienaam in.')
    if (person.status === 'living' && person.death)
      return setError(
        'Er is een overlijdensdatum ingevuld, maar onderaan staat dat deze persoon nog leeft. Pas een van de twee aan.',
      )
    if (person.partners.some((id) => children.includes(id) || person.parents.includes(id)))
      return setError(
        'Dezelfde persoon staat bij Partners en ook bij Ouders of Kinderen. Haal die persoon op één van beide plaatsen weg.',
      )
    const people = tree.people.map((p) => {
      if (p.id === person.id) return person
      const partners = updateLink(p.partners, person.id, person.partners.includes(p.id))
      const parents = updateLink(p.parents, person.id, children.includes(p.id))
      return partners === p.partners && parents === p.parents ? p : { ...p, partners, parents }
    })
    if (!current) people.unshift(person)
    if (ancestryCycle(people))
      return setError(
        'Met deze ouders en kinderen zou iemand zijn eigen voorouder worden. Kijk na wie u bij Ouders en Kinderen hebt gekozen.',
      )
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
      <p>
        Vul in wat u weet. Alleen een naam is verplicht: de rest kunt u later aanvullen. Onderaan kiest u of
        bezoekers deze persoon mogen zien.
      </p>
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
        <Field
          label="Geboortedatum"
          hint={nl.dateHint}
          value={person.birth}
          onChange={(birth) => patch({ birth })}
        />
        <Field
          label="Geboorteplaats"
          hint="De gemeente of het dorp, bijvoorbeeld Lokeren."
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
        label="Andere namen of schrijfwijzen"
        hint="Bijvoorbeeld een roepnaam of de spelling uit een oude akte. Zet een komma tussen twee namen. Bezoekers vinden de persoon ook op deze namen."
        value={person.aliases?.join(',')}
        onChange={(value) => patch({ aliases: value.split(',') })}
      />
      <Picture
        label="Portretfoto"
        hint="Kiest u een nieuwe foto, dan wordt deze persoon eerst weer privé. Zo kunt u de foto nakijken voor bezoekers hem zien."
        value={person.photo}
        change={(photo) => protect({ photo }, 'U hebt de foto gewijzigd.')}
      />
      <Field
        label="Korte levensbeschrijving"
        hint="Enkele zinnen over wie deze persoon was. Een langer verhaal schrijft u bij Verhalen."
        rows={4}
        value={person.bio}
        onChange={(bio) => patch({ bio })}
      />
      <fieldset>
        <legend>Gezin</legend>
        <p>
          Verbind deze persoon met familieleden die al in de stamboom staan. Staat iemand er nog niet in? Sla
          deze fiche dan eerst op en voeg die persoon toe bij Personen.
        </p>
        <PeoplePicker
          title="Ouders"
          selected={person.parents}
          exclude={[person.id]}
          people={tree.people}
          change={(parents) => patch({ parents })}
        />
        <PeoplePicker
          title="Partners"
          hint="Een echtgenoot, echtgenote of andere levenspartner. Meer dan één partner kan."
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
          change={(ids) => {
            setDirty(true)
            setChildren(ids)
          }}
        />
      </fieldset>
      <fieldset>
        <legend>Gebeurtenissen in dit leven</legend>
        <p>
          Bijvoorbeeld een doop, huwelijk, verhuizing of begrafenis. Geboorte en overlijden vult u bovenaan
          in. Hebt u een akte of foto die de gebeurtenis bewijst? Kies die dan als bron.
        </p>
        <datalist id="ad-event-types">
          {[
            'Doop',
            'Huwelijk',
            'Echtscheiding',
            'Begrafenis',
            'Verhuizing',
            'Beroep',
            'Militaire dienst',
            'Emigratie',
          ].map((type) => (
            <option key={type} value={type} />
          ))}
        </datalist>
        {person.events.map((event, i) => (
          <div key={i} className="ad-event">
            <div className="ad-grid">
              <Field
                label="Wat gebeurde er?"
                placeholder="Bijvoorbeeld Huwelijk"
                list="ad-event-types"
                value={event.type}
                required
                onChange={(type) => patchEvent(i, { type })}
              />
              <Field label="Datum" value={event.date} onChange={(date) => patchEvent(i, { date })} />
              <Field label="Plaats" value={event.place} onChange={(place) => patchEvent(i, { place })} />
              <label className="ad-field">
                Bron (akte, foto of document)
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
              label="Toelichting (mag leeg blijven)"
              value={event.description}
              onChange={(description) => patchEvent(i, { description })}
            />
            <button
              type="button"
              className="ad-link"
              onClick={() => patch({ events: person.events.filter((_, n) => n !== i) })}
            >
              <Trash2 size={16} /> Deze gebeurtenis weghalen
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
      {!!tree.site.branches?.length && (
        <fieldset>
          <legend>Familietakken</legend>
          <p>Vink aan bij welke tak of takken deze persoon hoort. Dit mag ook leeg blijven.</p>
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
        <legend>Wie mag deze persoon zien?</legend>
        <label className="ad-field">
          Is deze persoon overleden?
          <select
            value={person.status}
            onChange={(e) =>
              protect(
                { status: e.target.value as Person['status'] },
                'U hebt gewijzigd of deze persoon overleden is.',
              )
            }
          >
            <option value="deceased">Ja, overleden</option>
            <option value="living">Nee, nog in leven</option>
            <option value="unknown">Dat weet ik niet zeker</option>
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
              Ik heb de gegevens en de foto nagekeken. Toon deze persoon aan bezoekers.
            </label>
            {hidden && !showable(person) && (
              <p className="ad-note">
                <LockKeyhole size={20} />
                {hidden} Daarom staat deze persoon weer op privé. Vink het vakje opnieuw aan als alles klopt.
              </p>
            )}
            <small>
              {showable(person)
                ? 'Na de volgende publicatie kan iedereen deze persoon op de website zien.'
                : 'Zolang het vakje uit staat, zien alleen de beheerders deze persoon.'}
            </small>
          </>
        ) : (
          <p className="ad-note">
            <LockKeyhole size={20} />
            Deze persoon blijft privé. Om de privacy te beschermen toont de website nooit levende personen, en
            ook niemand van wie u niet zeker weet of die overleden is.
          </p>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <FormActions
        busy={busy}
        cancel={() => {
          if (!dirty || confirm(nl.discard)) cancel()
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
      setStatus(
        'Nog niet opgeslagen. Uw werk staat tijdelijk in dit tabblad. Kies Concept opslaan om het echt te bewaren.',
      )
    } catch {
      setStatus('Nog niet opgeslagen. Kies Concept opslaan om uw werk te bewaren.')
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
    return person && showable(person) ? [] : [person ? individualName(person) : 'een onbekende persoon']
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
      <h2>{current?.title || (isStory ? 'Verhaal schrijven' : 'Bron toevoegen')}</h2>
      {!current && !isStory && (
        <p>
          Een bron is een akte, foto, bidprentje of ander document. Geef het een duidelijke titel, voeg het
          bestand toe en kies wie erop of erin voorkomt.
        </p>
      )}
      {recovery && (
        <div className="ad-note">
          <span>U was hier eerder aan het werk en hebt toen niet opgeslagen. Wilt u daarmee verdergaan?</span>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setRecord(JSON.parse(recovery))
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
            Nee, opnieuw beginnen
          </button>
        </div>
      )}
      <fieldset disabled={loading || !!recovery} className="ad-content">
        <Field
          label="Titel"
          placeholder={
            isStory
              ? 'Bijvoorbeeld: Een zondag op de hoeve'
              : 'Bijvoorbeeld: Bidprentje van Marie de Wilde, 1942'
          }
          value={record.title}
          required
          onChange={(title) => patch({ title })}
        />
        {('people' in record || record.image) && (
          <Picture
            label={isStory ? 'Foto bovenaan het verhaal' : 'Afbeelding'}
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
              In welke verzameling hoort dit?
              <select
                value={record.collectionId ?? ''}
                onChange={(e) => patch({ collectionId: e.target.value || undefined })}
              >
                <option value="">Laat Patroniem kiezen</option>
                {tree.site.collections.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="ad-grid">
              <Field
                label="Datum van het document"
                hint={nl.dateHint}
                value={record.date}
                onChange={(date) => patch({ date })}
              />
              <Field
                label="Plaats"
                hint="Waar het document is opgemaakt of de foto is genomen."
                value={record.place}
                onChange={(place) => patch({ place })}
              />
            </div>
            <Field
              label="Bronvermelding"
              hint="Waar wordt het origineel bewaard? Bijvoorbeeld: Rijksarchief Gent, burgerlijke stand Lokeren, huwelijken 1898, akte 24. Of: familiealbum van tante Lea."
              value={record.citation}
              onChange={(citation) => patch({ citation })}
            />
          </>
        )}
        {'people' in record ? (
          <>
            <Writer key={record.id + String(!!recovery) + loadCount} story={record} change={patch} />
            <details>
              <summary>Voor gevorderden: het verhaal als tekstbestand bewaren of inlezen</summary>
              <p>
                U kunt het verhaal downloaden als Markdown-bestand (.md), een eenvoudig tekstbestand, en het
                later weer inlezen. De titel, de tekst en de koppelingen gaan mee. De foto en uw keuze over
                zichtbaarheid niet.
              </p>
              <button
                type="button"
                className="btn"
                onClick={() => downloadText('artikel.md', articleFile(record))}
              >
                Verhaal downloaden
              </button>
              <label className="ad-field">
                Een verhaal uit een bestand inlezen
                <input
                  type="file"
                  accept=".md"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    try {
                      if (file.size > 500000)
                        throw Error('Dit bestand is te groot. Kies een tekstbestand tot 500 kB.')
                      const article = readArticle(await file.text(), tree)
                      if (
                        (record.title || record.text) &&
                        !confirm(
                          'De titel, tekst en koppelingen die er nu staan, worden vervangen door die uit het bestand. Doorgaan?',
                        )
                      )
                        return
                      patch(article)
                      loaded((v) => v + 1)
                      fileFailed('')
                    } catch (e) {
                      fileFailed(
                        e instanceof Error
                          ? e.message
                          : 'Dit bestand kan niet worden gelezen. Kies een Markdown-bestand (.md).',
                      )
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
            label="Transcriptie"
            hint="Typ hier over wat er in het document staat. Zo kunnen bezoekers een moeilijk leesbaar handschrift toch lezen. Dit mag leeg blijven."
            rows={9}
            value={record.text}
            onChange={(text) => patch({ text })}
          />
        )}
        <PeoplePicker
          title="Betrokken personen"
          hint={
            isStory
              ? 'Over wie gaat dit verhaal? Het verschijnt dan ook op hun persoonspagina.'
              : 'Wie staat op de foto of wordt in het document genoemd?'
          }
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
                placeholder={index ? undefined : 'Bijvoorbeeld bruid, getuige of overledene'}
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
            <span>
              {isStory ? 'Dit verhaal' : 'Deze bron'} blijft privé, omdat {hiddenPeople.join(', ')}{' '}
              {hiddenPeople.length === 1 ? 'zelf nog privé is' : 'zelf nog privé zijn'}. Maak eerst die{' '}
              {hiddenPeople.length === 1 ? 'persoon' : 'personen'} zichtbaar, of haal de koppeling weg.
            </span>
          </p>
        )}
        <label className="ad-check">
          <input
            type="checkbox"
            disabled={restricted}
            checked={record.approved && !restricted}
            onChange={(e) => setRecord({ ...record, approved: e.target.checked })}
          />
          Tekst, afbeeldingen en rechten zijn nagekeken. Toon dit aan bezoekers.
        </label>
        <small>
          Vink dit pas aan als er geen levende personen herkenbaar in voorkomen en u de foto of tekst mag
          delen. Zolang het vakje uit staat, zien alleen de beheerders dit.
        </small>
      </fieldset>
      <small role="status">{status}</small>
      <FormActions
        busy={busy || loading || !!recovery}
        cancel={() => {
          if (!dirty || confirm(nl.discard)) {
            if (!recovery) clearDraft()
            cancel()
          }
        }}
      />
    </form>
  )
}
