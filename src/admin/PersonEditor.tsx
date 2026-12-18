import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Person } from '../model'
import { ancestryCycle } from '../shared/validate'
import { adminCopy as copy, adminText, editorText as text } from '../locales/nl/admin'
import { Picture } from './Picture'
import { deleteDraft, DeleteDraft, type EditorProps, Withdrawal } from './EditorActions'
import { newPerson, updateLink } from './editModel'
import { useUnsavedGuard } from './useUnsavedGuard'
import { Field, FormActions, individualName, PeoplePicker, showable, uniqueId } from './fields'

export function PersonEditor({ tree, save, busy, cancel, current }: EditorProps & { current?: Person }) {
  const [person, setPerson] = useState<Person>(() => current ?? newPerson(uniqueId()))
  const [children, setChildren] = useState(() =>
    tree.people.filter((p) => p.parents.includes(person.id)).map((p) => p.id),
  )
  const [error, setError] = useState('')
  const [invalidName, setInvalidName] = useState(false)
  const nameFields = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(false)
  const [dirty, setDirty] = useState(false)
  const guard = useUnsavedGuard(dirty || loading)
  const running = useRef(false)
  const deleteController = useRef<AbortController | null>(null)
  useEffect(() => () => deleteController.current?.abort(), [])
  const patch = (change: Partial<Person>) => {
    setDirty(true)
    setPerson((previous) => ({ ...previous, ...change }))
  }
  function clearNameError() {
    setInvalidName(false)
    setError((message) => (message === copy.nameError ? '' : message))
  }
  const patchEvent = (index: number, change: Partial<Person['events'][number]>) => {
    setDirty(true)
    setPerson((previous) => ({
      ...previous,
      events: previous.events.map((event, i) => (i === index ? { ...event, ...change } : event)),
    }))
  }
  async function submit() {
    if (running.current || busy || loading) return
    if (!person.first.trim() && !person.last.trim()) {
      setInvalidName(true)
      setError(copy.nameError)
      nameFields.current?.querySelector('input')?.focus()
      return
    }
    if (person.status === 'living' && person.death) return setError(copy.livingDeathError)
    if (person.partners.some((id) => children.includes(id) || person.parents.includes(id)))
      return setError(copy.partnerError)
    const normalized = { ...person, aliases: person.aliases?.map((alias) => alias.trim()).filter(Boolean) }
    const people = tree.people.map((p) => {
      if (p.id === person.id) return normalized
      const partners = updateLink(p.partners, person.id, person.partners.includes(p.id))
      const parents = updateLink(p.parents, person.id, children.includes(p.id))
      return partners === p.partners && parents === p.parents ? p : { ...p, partners, parents }
    })
    if (!current) people.unshift(normalized)
    if (ancestryCycle(people)) return setError(copy.ancestorError)
    running.current = true
    try {
      if (
        await save(
          { ...tree, people },
          individualName(person) + (current ? copy.updatedSuffix : copy.addedSuffix),
        )
      )
        guard.leave(cancel)
    } finally {
      running.current = false
    }
  }

  return (
    <form
      className="ad-form"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      {guard.dialog}
      <h2>{current ? individualName(current) : copy.addPerson}</h2>
      {!!tree.site.branches?.length && (
        <details>
          <summary>
            {copy.familyBranchesCount}
            {person.branches?.length ?? 0})
          </summary>
          {tree.site.branches.map((b) => (
            <label key={b.id} className="ad-check">
              <input
                type="checkbox"
                checked={person.branches?.includes(b.id) ?? false}
                onChange={(e) => {
                  const checked = e.target.checked
                  setDirty(true)
                  setPerson((previous) => ({
                    ...previous,
                    branches: updateLink(previous.branches ?? [], b.id, checked),
                  }))
                }}
              />
              {[b.title, b.place].filter(Boolean).join(' · ')}
            </label>
          ))}
        </details>
      )}
      <div className="ad-grid" ref={nameFields}>
        <Field
          label={copy.firstNames}
          value={person.first}
          invalid={invalidName}
          error={invalidName ? error : undefined}
          onChange={(first) => {
            if (first.trim()) clearNameError()
            patch({ first })
          }}
        />
        <Field
          label={copy.lastName}
          value={person.last}
          onChange={(last) => {
            if (last.trim()) clearNameError()
            patch({ last })
          }}
        />
        <label className="ad-field">
          {copy.sex}
          <select value={person.sex} onChange={(e) => patch({ sex: e.target.value as Person['sex'] })}>
            <option value="U">{copy.unknown}</option>
            <option value="F">{copy.female}</option>
            <option value="M">{copy.male}</option>
          </select>
        </label>
        <Field
          label={copy.occupation}
          value={person.occupation}
          onChange={(occupation) => patch({ occupation })}
        />
        <Field label={copy.birthDate} value={person.birth} onChange={(birth) => patch({ birth })} />
        <Field
          label={copy.birthPlace}
          value={person.birthPlace}
          onChange={(birthPlace) => patch({ birthPlace })}
        />
        <Field label={copy.deathDate} value={person.death} onChange={(death) => patch({ death })} />
        <Field
          label={copy.deathPlace}
          value={person.deathPlace}
          onChange={(deathPlace) => patch({ deathPlace })}
        />
      </div>
      <Field
        label={copy.aliases}
        hint={copy.aliasHint}
        value={person.aliases?.join(',')}
        onChange={(value) => patch({ aliases: value.split(',') })}
      />
      <Picture
        value={person.photo}
        change={(photo) => patch({ photo, private: true })}
        loading={loading}
        setLoading={setLoading}
      />
      <Field label={copy.lifeStory} rows={4} value={person.bio} onChange={(bio) => patch({ bio })} />
      <fieldset>
        <legend>{copy.family}</legend>
        <PeoplePicker
          title={copy.parents}
          selected={person.parents}
          exclude={[person.id]}
          people={tree.people}
          change={(parents) => patch({ parents })}
        />
        <PeoplePicker
          title={copy.partners}
          selected={person.partners}
          exclude={[person.id]}
          people={tree.people}
          change={(partners) => patch({ partners })}
        />
        <PeoplePicker
          title={copy.children}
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
        <legend>{copy.eventsAndSources}</legend>
        {person.events.map((event, i) => (
          <div key={i} className="ad-event">
            <div className="ad-grid">
              <Field
                label={copy.event}
                value={event.type}
                required
                onChange={(type) => patchEvent(i, { type })}
              />
              <Field label={copy.date} value={event.date} onChange={(date) => patchEvent(i, { date })} />
              <Field label={copy.place} value={event.place} onChange={(place) => patchEvent(i, { place })} />
              <label className="ad-field">
                {copy.source}
                <select
                  value={event.sourceId ?? ''}
                  onChange={(e) => patchEvent(i, { sourceId: e.target.value || undefined })}
                >
                  <option value="">{copy.noSource}</option>
                  {tree.sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Field
              label={copy.description}
              value={event.description}
              onChange={(description) => patchEvent(i, { description })}
            />
            <button
              type="button"
              className="ad-link"
              onClick={() => {
                setDirty(true)
                setPerson((previous) => ({
                  ...previous,
                  events: previous.events.filter((_, n) => n !== i),
                }))
              }}
            >
              <Trash2 size={16} /> {copy.removeEvent}
            </button>
          </div>
        ))}
        <button
          className="btn"
          type="button"
          onClick={() => {
            setDirty(true)
            setPerson((previous) => ({
              ...previous,
              events: [...previous.events, { type: '', date: '', place: '' }],
            }))
          }}
        >
          <Plus size={17} /> {copy.addEvent}
        </button>
      </fieldset>
      <fieldset>
        <legend>{copy.privacy}</legend>
        <label className="ad-field">
          {copy.lifeStatus}
          <select
            value={person.status}
            onChange={(e) => patch({ status: e.target.value as Person['status'], private: true })}
          >
            <option value="living">{copy.living}</option>
            <option value="unknown">{copy.unknown}</option>
            <option value="deceased">{copy.deceased}</option>
          </select>
        </label>
        <label className="ad-check">
          <input
            type="checkbox"
            disabled={person.status !== 'deceased' || person.withdrawn}
            checked={showable(person)}
            onChange={(e) => patch({ private: !e.target.checked })}
          />
          {copy.approvePerson}
        </label>
        <small>{copy.privateStatuses}</small>
        {current && (
          <Withdrawal
            withdrawn={person.withdrawn}
            busy={busy || loading}
            onWithdraw={async () => {
              if (running.current) return
              running.current = true
              try {
                const people = tree.people.map((item) =>
                  item.id === current.id ? { ...item, withdrawn: true } : item,
                )
                if (await save({ ...tree, people }, text.withdrawn)) {
                  setPerson({ ...current, withdrawn: true })
                  setDirty(false)
                }
              } finally {
                running.current = false
              }
            }}
          />
        )}
      </fieldset>
      {current && (
        <DeleteDraft
          busy={busy || loading || dirty}
          onDelete={() => {
            if (running.current) return
            running.current = true
            setLoading(true)
            const controller = new AbortController()
            deleteController.current = controller
            void deleteDraft(tree, 'people', current.id, save, controller.signal)
              .then((deleted) => {
                if (deleted) guard.leave(cancel)
              })
              .catch((reason) => {
                if (!controller.signal.aborted)
                  setError(reason instanceof Error ? reason.message : adminText.requestFailed)
              })
              .finally(() => {
                running.current = false
                if (!controller.signal.aborted) setLoading(false)
                if (deleteController.current === controller) deleteController.current = null
              })
          }}
        />
      )}
      <FormActions busy={busy || loading} cancel={cancel} error={invalidName ? undefined : error} />
    </form>
  )
}
