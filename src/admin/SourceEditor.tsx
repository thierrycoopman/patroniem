import { adminCopy as copy } from '../locales/nl/admin'
import type { Source, Tree } from '../model'
import { updateAt } from './editModel'
import { Field, individualName, SelectField } from './fields'
import { Files } from './Files'

export function SourceFields({
  record,
  tree,
  loading,
  setLoading,
  patch,
}: {
  record: Source
  tree: Tree
  loading: boolean
  setLoading: (active: boolean) => void
  patch: (change: Partial<Source>) => void
}) {
  return (
    <>
      <Files
        files={record.files}
        loading={loading}
        setLoading={setLoading}
        change={(files) => patch({ files })}
      />
      <SelectField
        label={copy.collection}
        value={record.collectionId ?? ''}
        onChange={(value) => patch({ collectionId: value || undefined })}
        options={[
          { value: '', label: copy.automatic },
          ...tree.site.collections.map((group) => ({ value: group.id, label: group.title })),
        ]}
      />
      <div className="ad-grid">
        <Field label={copy.date} value={record.date} onChange={(date) => patch({ date })} />
        <Field label={copy.place} value={record.place} onChange={(place) => patch({ place })} />
      </div>
      <Field label={copy.citation} value={record.citation} onChange={(citation) => patch({ citation })} />
      <Field label={copy.transcription} rows={9} value={record.text} onChange={(text) => patch({ text })} />
    </>
  )
}

export function SourceParticipantRoles({
  record,
  tree,
  onRoleChange,
}: {
  record: Source
  tree: Tree
  onRoleChange: (updater: (previous: Source) => Source) => void
}) {
  return (
    <>
      {record.participants.map((p, index) => {
        const person = tree.people.find((item) => item.id === p.personId)
        return (
          <Field
            key={p.personId}
            label={copy.roleOf + (person ? individualName(person) : p.personId)}
            value={p.role}
            onChange={(role) =>
              onRoleChange((previous) => ({
                ...previous,
                approved: false,
                participants: updateAt(previous.participants, index, { role }),
              }))
            }
          />
        )
      })}
    </>
  )
}
