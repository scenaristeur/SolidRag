import { describe, it, expect } from 'vitest'
import { renderMarkdown, escapeHtml } from './markdown'

describe('rendu Markdown du chat', () => {
  it('rend un lien Markdown cliquable', () => {
    const html = renderMarkdown(
      'Voir [le document](https://pod.example/doc.md).'
    )

    expect(html).toContain(
      '<a href="https://pod.example/doc.md" target="_blank" rel="noopener noreferrer">le document</a>'
    )
  })

  it('rend une URL nue cliquable', () => {
    const html = renderMarkdown('Source : https://pod.example/doc.md')

    expect(html).toContain(
      '<a href="https://pod.example/doc.md" target="_blank" rel="noopener noreferrer">https://pod.example/doc.md</a>'
    )
  })

  it('exclut la ponctuation finale de l’URL', () => {
    const html = renderMarkdown('Source : https://pod.example/doc.md.')

    expect(html).toContain('>https://pod.example/doc.md</a>.')
  })

  it('exclut un crochet fermant de l’URL', () => {
    const html = renderMarkdown('[Extrait 1 — source : https://pod.example/doc.md]')

    expect(html).toContain('href="https://pod.example/doc.md"')
    expect(html).not.toContain('href="https://pod.example/doc.md]"')
  })

  it('échappe le HTML pour éviter les injections', () => {
    const html = renderMarkdown('<script>alert(1)</script>')

    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('refuse les protocoles non sûrs', () => {
    const html = renderMarkdown('[clic](javascript:alert(1))')

    expect(html).not.toContain('href="javascript:')
    expect(html).toContain('[clic](javascript:alert(1))')
  })

  it('convertit les retours ligne en sauts de ligne', () => {
    expect(renderMarkdown('ligne 1\nligne 2')).toBe('ligne 1<br>ligne 2')
  })

  it('rend le gras et le code inline', () => {
    expect(renderMarkdown('**Sources :** `code`'))
      .toBe('<strong>Sources :</strong> <code>code</code>')
  })

  it('échappe les caractères HTML', () => {
    expect(escapeHtml('a & b < c > d "e" \'f\''))
      .toBe('a &amp; b &lt; c &gt; d &quot;e&quot; &#39;f&#39;')
  })
})
