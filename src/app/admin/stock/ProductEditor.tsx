'use client'

import { useState } from 'react'
import Image from 'next/image'
import { supabase } from '@/lib/supabase'

export type EditableProduct = { publicado:boolean; destaque:boolean; ordem:number; stock:number; id: string; nome: string; descricao: string | null; categoria: string; preco: number; tamanhos: string[] | null; imagem_url: string | null; galeria: string[] | null; updated_at: string }

export default function ProductEditor({ product, onClose, onSaved }: { product: EditableProduct; onClose: () => void; onSaved: () => void }) {
  const [published,setPublished] = useState(product.publicado && product.preco>0)
  const [featured,setFeatured] = useState(product.destaque && product.stock>0)
  const [position,setPosition] = useState(String(product.ordem))
  const [stock,setStock] = useState(String(product.stock))
  const [preview,setPreview] = useState(false)
  const [nome, setNome] = useState(product.nome)
  const [descricao, setDescricao] = useState(product.descricao || '')
  const [categoria, setCategoria] = useState(product.categoria)
  const [preco, setPreco] = useState(String(product.preco))
  const [tamanhos, setTamanhos] = useState(Array.isArray(product.tamanhos) ? product.tamanhos.join(', ') : '')
  const [images, setImages] = useState<string[]>([product.imagem_url, ...(Array.isArray(product.galeria) ? product.galeria : [])].filter((url): url is string => typeof url === 'string' && !!url).slice(0, 3))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function token() {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) throw new Error('Sessão expirada. Entre novamente.')
    return session.access_token
  }
  const [library, setLibrary] = useState<{name: string; url: string}[] | null>(null)
  const [search, setSearch] = useState('')
  async function showPhotos() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/product-image/', { headers: { Authorization: 'Bearer ' + await token() }, cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      setLibrary(data.photos)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao abrir as fotografias.')
    } finally { setBusy(false) }
  }
  async function upload(file: File) {
    if (images.length >= 3) return
    setBusy(true); setError('')
    try {
      if (file.size > 3 * 1024 * 1024) throw new Error('A fotografia deve ter até 3 MB.')
      const form = new FormData(); form.append('productId', product.id); form.append('file', file)
      const response = await fetch('/api/admin/product-image', { method: 'POST', headers: { Authorization: `Bearer ${await token()}` }, body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setImages(current => [...current, result.url])
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível carregar a fotografia.') }
    setBusy(false)
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const amount = Number(preco.replace(',', '.'))
      if (!preco.trim() || !Number.isFinite(amount) || amount < 0) throw new Error('Indique um preço válido.')
      const response = await fetch('/api/admin/product', { method: 'PATCH', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: product.id, publicado:published,destaque:published && featured && Number(stock)>0,ordem:Number(position),stock:Number(stock), updated_at: product.updated_at, nome, descricao, categoria, preco: amount, tamanhos: tamanhos.split(',').map(s => s.trim()).filter(Boolean), images }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      onSaved()
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível guardar.') }
    setBusy(false)
  }
  return <div className="fixed inset-0 z-[9999] overflow-y-auto bg-[#29181b]/60 p-2 sm:p-5" role="dialog" aria-modal="true" aria-labelledby="editor-title"><form onSubmit={save} className="mx-auto my-4 max-w-2xl space-y-4 rounded-2xl bg-white p-4 sm:p-7 shadow-lg">
    <div className="flex items-start justify-between gap-4"><div><h2 id="editor-title" className="text-2xl font-semibold">Editar produto</h2><p className="text-sm text-gray-600">Adicione fotografias e prepare a informação para a loja.</p></div><button type="button" onClick={onClose} disabled={busy} className="rounded border px-3 py-1">Fechar</button></div>
    {error && <p role="alert" className="rounded bg-red-50 p-3 text-red-800">{error}</p>}
    <div className="rounded-xl bg-[#f7efe9] p-4 text-sm">
      <div className="flex flex-wrap gap-5">
        <label><input type="checkbox" checked={published} onChange={e=>setPublished(e.target.checked)} /> Visível na loja</label>
        <label><input type="checkbox" disabled={!published || !Number(stock)} checked={published && featured && !!Number(stock)} onChange={e=>setFeatured(e.target.checked)} /> Destacar na página inicial</label>
      </div>
      <p className="mt-2 text-xs">{published ? 'A página inicial mostra os três primeiros destaques com fotografia e stock.' : 'Rascunho privado. Só aparece no painel de gestão.'}</p>
    </div>
    <div className="grid grid-cols-2 gap-3 text-sm">
      <label>Stock<input className="mt-1 w-full rounded-lg border p-2" required type="number" min="0" max="1000000" value={stock} onChange={e=>setStock(e.target.value)}/></label>
      <label>Ordem na loja<input className="mt-1 w-full rounded-lg border p-2" required type="number" min="1" max="9999" value={position} onChange={e=>setPosition(e.target.value)}/></label>
    </div>
    <p className="text-xs text-stone-600">1 aparece primeiro. Use 9999 para manter a ordem por novidade. Os esgotados ficam no fim.</p>
    <label className="block text-sm font-medium">Nome<input value={nome} onChange={e => setNome(e.target.value)} required maxLength={255} className="mt-1 w-full rounded border p-2" /></label>
    <label className="block text-sm font-medium">Descrição<textarea value={descricao} onChange={e => setDescricao(e.target.value)} maxLength={10000} rows={4} className="mt-1 w-full rounded border p-2" /></label>
    <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Categoria<datalist id="familias">{["Roupa","Vestuário","Velas","Decoração","Mobiliário","Têxteis","Joias"].slice(1).map(v=><option key={v} value={v}/>)}</datalist><input list="familias" value={categoria} onChange={e => setCategoria(e.target.value)} required maxLength={100} className="mt-1 w-full rounded border p-2" /></label><label className="block text-sm font-medium">Preço (€)<input value={preco} onChange={e => setPreco(e.target.value)} required inputMode="decimal" className="mt-1 w-full rounded border p-2" /></label></div>
    <label className="block text-sm font-medium">Tamanhos disponíveis <span className="font-normal text-gray-500">(opcional, separados por vírgulas)</span><input value={tamanhos} onChange={e => setTamanhos(e.target.value)} placeholder="Ex.: S, M, L" className="mt-1 w-full rounded border p-2" /></label>
    <p className="text-sm text-gray-600">O preço será atualizado pelo relatório do ZSBMS quando voltar a importar este produto.</p>
    <div><h3 className="font-semibold">Fotografias ({images.length}/3)</h3><p className="text-sm text-gray-600">A primeira é a imagem principal. JPEG, PNG ou WebP, até 3 MB cada.</p><div className="mt-3 flex flex-wrap gap-3">{images.map((url, index) => <div key={url} className="w-32 rounded border p-2"><Image src={url} alt={`Fotografia ${index + 1}`} width={112} height={112} unoptimized className="h-28 w-full object-cover" /><p className="mt-1 text-xs">{index === 0 ? 'Principal' : `Fotografia ${index + 1}`}</p><div className="mt-1 flex gap-2">{index > 0 && <button type="button" disabled={busy} onClick={() => setImages(current => [url, ...current.filter(v => v !== url)])} className="text-xs underline">Tornar principal</button>}<button type="button" disabled={busy} onClick={() => setImages(current => current.filter(v => v !== url))} className="text-xs underline">Retirar</button></div></div>)}</div>
    {images.length < 3 && <div className="mt-3">
      <button type="button" disabled={busy} className="rounded border px-4 py-2 text-sm" onClick={() => library ? setLibrary(null) : void showPhotos()}>{library ? 'Fechar fotografias' : 'Escolher fotografias guardadas'}</button>
      {library && <>
        <input aria-label="Pesquisar fotografias" placeholder="Pesquisar pelo nome da fotografia" value={search} onChange={e => setSearch(e.target.value)} className="my-3 w-full rounded border p-2" />
        <div className="grid max-h-80 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4">
          {library.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase())).map(p => (
            <button type="button" key={p.url} disabled={busy || images.includes(p.url)} className="break-words rounded border p-1 text-xs disabled:opacity-40" onClick={() => setImages(prev => prev.length < 3 && !prev.includes(p.url) ? [...prev,p.url] : prev)}>
              <Image src={p.url} alt="" width={128} height={128} unoptimized className="mb-1 h-32 w-full object-contain" />{p.name}
            </button>
          ))}
        </div>
      </>}
    </div>}
    {images.length < 3 && <label className="mt-3 inline-block cursor-pointer rounded border px-4 py-2 text-sm">{busy ? 'A carregar…' : 'Adicionar fotografia'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file) }} /></label>}</div>
    <button type="button" className="text-sm underline underline-offset-4" onClick={()=>setPreview(!preview)}>{preview?'Fechar pré-visualização':'Pré-visualizar antes de guardar'}</button>
    {preview && <article className="grid gap-4 rounded-xl bg-[#faf6f1] p-5 sm:grid-cols-2">
      <div>{images[0]?<Image src={images[0]} width={310} height={390} alt={nome} unoptimized className="aspect-[4/5] w-full rounded-xl object-cover"/>:<p>Sem fotografia</p>}
      <div className="mt-2 flex gap-2">{images.slice(1).map(src=><Image key={src} src={src} alt="" width={60} height={60} unoptimized/>)}</div></div>
      <div className="min-w-0 break-words"><small>{categoria}</small><h3 className="my-3 font-serif text-2xl">{nome}</h3>
      <strong>{Number(preco.replace(',','.')).toLocaleString('pt-PT',{style:'currency',currency:'EUR'})}</strong>
      <p className="my-4 whitespace-pre-line text-sm">{descricao}</p><p>{tamanhos}</p><p>{Number(stock)>0?'Disponível':'Esgotado'}</p></div>
    </article>}
    {error && <p className="text-red-700">{error}</p>}
    <div className="sticky bottom-0 flex flex-wrap gap-2 border-t bg-white py-3"><button type="submit" disabled={busy} className="rounded bg-redvelvet-700 px-5 py-2 text-white disabled:opacity-40">{busy ? 'Aguarde…' : published ? (product.publicado ? 'Guardar alterações' : 'Publicar produto') : 'Guardar como rascunho'}</button><button type="button" onClick={onClose} disabled={busy} className="rounded border px-5 py-2">Cancelar</button></div>
  </form></div>
}
