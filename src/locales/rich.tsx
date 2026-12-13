import { Fragment, type ReactNode } from 'react'

// Places elements inside a translated sentence: rich('Kies {link} om verder te gaan.', { link: <a /> }).
// The sentence stays whole in the catalogue, so a translator can move the placeholder.
export function rich(text: string, parts: Record<string, ReactNode>) {
  return text.split(/(\{\w+\})/).map((piece, index) => {
    const key = piece.match(/^\{(\w+)\}$/)?.[1]
    return <Fragment key={index}>{key && key in parts ? parts[key] : piece}</Fragment>
  })
}
