'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { formatPrice } from '@/lib/shop'
import { isCategoryExcluded } from '@/lib/categoryFilterConfig'
import { normalizeCategoryForFilter as norm } from '@/lib/categoryUtils'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import ImportPanel from './ImportPanel'
import ProductEditor, { EditableProduct } from './ProductEditor'
import OrdersPanel from './OrdersPanel'

type Product = EditableProduct & { codigo: string; referencia: string; stock: number }

export default function StockPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [hasAccess, setHasAccess] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { data: { session } } = await supabase.auth.getSession()
    setSignedIn(!!session)
    if (!session) { setProducts([]); setHasAccess(false); setLoading(false); return }
    try {
      const response = await fetch('/api/admin/stock/', { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setProducts(result.data)
      setHasAccess(true)
      setMessage('')
    } catch (error) { setHasAccess(false); setMessage(error instanceof Error ? error.message : 'Erro ao carregar produtos.') }
    setLoading(false)
  }, [])
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        clearTimeout(timer)
        setSignedIn(false); setProducts([]); setEditing(null); setHasAccess(false); setLoading(false)
      } else if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
        clearTimeout(timer)
        timer = setTimeout(() => void load(), 0)
      }
    })
    return () => { clearTimeout(timer); subscription.unsubscribe() }
  }, [load])
  const [section,tab] = useState('Catálogo')
  const [filter,choose] = useState('Todos')
  const [family,select] = useState('')
  const [limit,more] = useState(24)
  const [creating,create] = useState(false)
  const visible = (p:Product) => p.publicado && p.preco>0 && !isCategoryExcluded(norm(p.categoria))
  const filters:Record<string,(p:Product)=>boolean> = {
    Todos:()=>true, Publicados:visible, Rascunhos:p=>!p.publicado, Destaques:p=>p.destaque,
    'Sem foto':p=>!p.imagem_url, 'Sem descrição':p=>!p.descricao?.trim(), Esgotados:p=>!p.stock, 'Sem preço':p=>!Number(p.preco)
  }
  const categories=useMemo(()=>Array.from(new Set(products.map(p=>norm(p.categoria)))).sort(),[products])
  const filtered=products.filter(p=>filters[filter](p) && (!family||norm(p.categoria)===family) && norm([p.nome,p.codigo,p.referencia].join(' ')).includes(norm(query)))
    .sort((a,b)=>Number(!a.stock)-Number(!b.stock)||a.ordem-b.ordem||a.nome.localeCompare(b.nome,'pt'))
  async function draft(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    setBusy('create');setMessage('')
    try {
      const {data:{session}}=await supabase.auth.getSession()
      if(!session) throw new Error('Volte a iniciar sessão.')
      const response=await fetch('/api/admin/product/',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({nome:form.get('nome'),codigo:String(form.get('codigo')).trim()||'RV-'+crypto.randomUUID().slice(0,12)})})
      const result=await response.json()
      if(!response.ok) throw new Error(result.error)
      setProducts(prev=>[result.data,...prev]);create(false);choose('Rascunhos');select('');setQuery(result.data.codigo);setEditing(result.data)
    } catch(e){setMessage(e instanceof Error?e.message:'Erro ao criar produto.')}
    finally{setBusy(null)}
  }
  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setLoading(true); setMessage('')
    const { error } = await supabase.auth.signInWithPassword({ email:email.trim(), password })
    if (error) { setMessage('Não foi possível iniciar sessão. Confirme os dados.'); setLoading(false); return }
    setPassword('')
  }
  async function update(product: Product, stock: number) {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) { setMessage('Sessão expirada. Inicie sessão novamente.'); setSignedIn(false); return }
    setBusy(product.id); setMessage('')
    try {
      const response = await fetch('/api/admin/stock/', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ id: product.id, stock, previousStock: product.stock }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setProducts(current => current.map(p => p.id === product.id ? result.data : p))
      setMessage(`Stock de ${product.nome} atualizado para ${stock}.`)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Erro ao atualizar stock.') }
    setBusy(null)
  }
  return <main className="min-h-screen bg-cream-50 px-4 py-10"><div className="mx-auto max-w-5xl">
    <Link href="/" className="text-sm text-redvelvet-600">← Voltar à loja</Link>
    <h1 className="mt-4 font-serif text-4xl text-redvelvet-900">Gestão da loja</h1>
    <p className="mt-2 text-redvelvet-700">RedVelvet · Lisboa</p>
    {message && <p role="status" className="mt-4 rounded bg-white p-4 text-redvelvet-800">{message}</p>}
    {!signedIn && !loading && <form onSubmit={login} className="mt-8 max-w-md space-y-4 rounded-lg bg-white p-6 shadow-sm"><h2 className="text-xl font-semibold">Entrar na gestão</h2><p className="text-sm text-stone-600">Já confirmou o email? Use o endereço e a palavra-passe que escolheu no registo.</p><label className="block">Email<input className="mt-1 w-full rounded border p-2" type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label><label className="block">Palavra-passe<input className="mt-1 w-full rounded border p-2" type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label><button className="rounded bg-redvelvet-700 px-4 py-2 text-white">Entrar</button></form>}
    {loading && <p className="mt-6">A carregar…</p>}
    {signedIn && !hasAccess && !loading && <button onClick={async () => { await supabase.auth.signOut(); setSignedIn(false); setProducts([]); setMessage('') }} className="mt-4 rounded border bg-white px-4 py-2">Sair e usar outra conta</button>}
    {signedIn && hasAccess && <>
      <nav className="my-6 flex flex-wrap gap-2 border-b border-stone-200 pb-4">
        {['Catálogo','Encomendas','Importar stock'].map(t=><button key={t} aria-pressed={section===t} onClick={()=>tab(t)} className={'rounded-full px-4 py-2 text-sm '+(section===t?'bg-[#681932] text-white':'bg-white')}>{t}</button>)}
        <button className="ml-auto px-2 text-sm underline" onClick={async()=>{await supabase.auth.signOut();setSignedIn(false);setHasAccess(false);setProducts([])}}>Sair</button>
      </nav>
      {section==='Encomendas' ? <OrdersPanel onChange={()=>void load()}/> : section==='Importar stock' ? <ImportPanel existingProducts={products} onDone={()=>void load()}/> : <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{['Publicados','Rascunhos','Sem foto','Esgotados'].map(k=><button key={k} onClick={()=>{choose(k);setQuery('');select('');more(24)}} className={'rounded-2xl border bg-white p-4 text-left '+(filter===k?'border-[#681932]':'border-transparent')}><span className="text-sm text-stone-600">{k}</span><strong className="mt-1 block font-serif text-3xl font-normal">{products.filter(filters[k]).length}</strong></button>)}</div>
      <div className="my-6 flex flex-wrap items-center justify-between gap-3"><h2 className="font-serif text-2xl">Produtos · {filtered.length}</h2>
      <button onClick={()=>create(!creating)} className="rounded-full bg-[#681932] px-5 py-3 text-sm text-white">{creating?'Cancelar':'+ Novo produto'}</button></div>
      {creating && <form onSubmit={draft} className="mb-5 grid gap-3 rounded-2xl bg-white p-5 text-sm sm:grid-cols-2">
        <label>Nome do produto<input autoFocus required maxLength={255} name="nome" className="mt-1 w-full rounded-lg border p-3"/></label>
        <label>Código ZSBMS (opcional)<input name="codigo" maxLength={50} placeholder="Gerar automaticamente" className="mt-1 w-full rounded-lg border p-3"/></label>
        <p>Se o artigo já existe na loja física, use o mesmo código para sincronizar o preço e o stock na próxima importação.</p>
        <button disabled={busy!==null} className="rounded-lg bg-[#681932] p-3 text-white">Criar rascunho e editar</button>
      </form>}
      <div className="flex flex-wrap gap-2 text-sm">
        <input aria-label="Pesquisar produtos" value={query} onChange={e=>{setQuery(e.target.value);more(24)}} placeholder="Pesquisar nome, código ou referência" className="min-w-0 flex-auto rounded-xl border p-3"/>
        <select aria-label="Categoria" value={family} onChange={e=>{select(e.target.value);more(24)}} className="rounded-xl border bg-white px-3 py-2"><option value="">Todas as categorias</option>{categories.map(v=><option key={v}>{v}</option>)}</select>
        <button onClick={()=>void load()} className="rounded-xl border bg-white p-3">Atualizar</button>
      </div>
      <div className="my-4 flex flex-wrap gap-2">{Object.keys(filters).map(k=><button key={k} aria-pressed={filter===k} onClick={()=>{choose(k);more(24)}} className={'rounded-full border px-3 py-2 text-xs '+(filter===k?'bg-stone-900 text-white':'bg-white')}>{k}</button>)}</div>
      {!filtered.length && <button className="my-8 underline" onClick={()=>{choose('Todos');select('');setQuery('')}}>Sem resultados · Limpar filtros</button>}
      <ul className="divide-y divide-stone-100 rounded-2xl bg-white">
      {filtered.slice(0,limit).map(p=><li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
        <button className="flex min-w-0 basis-full items-center gap-4 text-left md:flex-1" onClick={()=>setEditing(p)}>
        {p.imagem_url?<Image src={p.imagem_url} alt="" width={64} height={80} unoptimized className="h-20 w-16 shrink-0 rounded-lg object-cover"/>:<span className="grid h-20 w-16 shrink-0 place-items-center rounded-lg bg-[#f7efe9] text-xs text-[#681932]">+ Foto</span>}
        <span className="min-w-0 break-words"><span className="text-xs text-stone-500">{p.codigo} · {p.categoria}{p.destaque?' · ★ Destaque':''}</span><strong className="block font-medium">{p.nome}</strong>
        <span className="text-sm">{formatPrice(Number(p.preco))} · {visible(p)?'Publicado':p.publicado?'Oculto':'Rascunho'}{p.ordem<9999?' · Nº '+p.ordem:''}</span></span></button>
        <div className="flex items-center rounded-full border text-sm"><button disabled={busy!==null || !p.stock} className="p-3 disabled:opacity-30" onClick={()=>void update(p,p.stock-1)}>− Vendi 1</button><strong className="px-2">{p.stock}</strong><button disabled={busy!==null} className="p-3" onClick={()=>void update(p,p.stock+1)}>+ Repor</button></div>
        <button disabled={busy!==null||!p.stock} className="px-2 py-2 text-xs disabled:opacity-40" onClick={()=>{if(window.confirm("Marcar como esgotado: "+p.nome+"?")) void update(p,0)}}>Esgotar</button><button onClick={()=>setEditing(p)} className="ml-auto rounded-full bg-[#f7efe9] px-4 py-3 text-sm text-[#681932]">Editar</button>
      </li>)}</ul>
      {filtered.length>limit && <button className="my-5 w-full rounded-xl border bg-white p-3" onClick={()=>more(limit+24)}>Ver mais produtos</button>}
      {editing && <ProductEditor product={editing} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);choose('Todos');select('');setQuery(editing.codigo);void load()}}/>}
      </>}
    </>}
  </div></main>
}
