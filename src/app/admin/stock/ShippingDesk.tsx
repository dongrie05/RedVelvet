'use client'

import { useState } from 'react'
import { formatPrice } from '@/lib/shop'
import { readAmount, packageInfo, compareCosts } from './shippingMath'

const labels = ['Peso (kg)', 'Comprimento (cm)', 'Largura (cm)', 'Altura (cm)', 'Portes cobrados (€)', 'NextExpress (€)', 'CTT diretos (€)', 'Embalagem (€)']

export default function ShippingDesk({ charged, address }: { charged?: number | null; address?: string }) {
  const fixed = charged != null && Number.isFinite(Number(charged))
  const [values, setValues] = useState(['', '', '', '', fixed ? String(charged).replace('.', ',') : '', '', '', '0'])
  const [notice, setNotice] = useState('')
  const [weight, length, width, height, collected, next, ctt, packing] = values.map(readAmount)
  const info = packageInfo(weight ?? 0, length ?? 0, width ?? 0, height ?? 0)
  const kg = (n: number) => n.toLocaleString('pt-PT', { maximumFractionDigits: 3 }) + ' kg'
  async function copy() {
    try {
      await navigator.clipboard.writeText(address || '')
      setNotice('Dados copiados. Cole no portal da transportadora e confirme a morada.')
    } catch { setNotice('Selecione e copie os dados da encomenda manualmente.') }
  }
  return <details className="my-4 rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm">
    <summary className="cursor-pointer font-semibold text-redvelvet-700">{address ? 'Preparar envio' : 'Comparar portes · NextExpress e CTT'}</summary>
    {address && <div className="mt-4"><button type="button" className="rounded border bg-white px-3 py-2" onClick={copy}>Copiar destinatário e contactos</button><span className="ml-2" role="status">{notice}</span></div>}
    <h3 className="mt-4 font-medium">1. Pese e meça a caixa já fechada</h3>
    <p className="mb-3 text-gray-600">Uma embalagem por simulação, para Portugal ou Espanha.</p>
    {[0, 4].map(start => <div key={start}>
      {start === 4 && <>
        <h3 className="mt-5 font-medium">2. Compare as propostas para o mesmo serviço</h3>
        <p className="mb-3 text-gray-600">Introduza preços finais com IVA, recolha e suplementos. Deixe em branco se ainda não tem cotação. Para portes grátis, indique 0 nos portes cobrados.</p>
      </>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {labels.slice(start,start+4).map((label, offset) => {
          const index = start + offset
          const invalid = values[index] !== '' && (readAmount(values[index]) == null || (index < 4 && !Number(readAmount(values[index]))) || (index >= 4 && /[.,]\d{3}/.test(values[index])))
          return <label key={label} className="min-w-0">{label}
            <input inputMode="decimal" value={values[index]} readOnly={index === 4 && fixed} aria-invalid={invalid}
              onChange={e => setValues(values.map((v,i) => i === index ? e.target.value : v))}
              className="mt-1 block w-full rounded border bg-white p-2 read-only:bg-stone-100" />
            {invalid && <span className="text-red-700">{index < 4 ? 'Use um valor positivo.' : 'Use euros com até duas casas decimais.'}</span>}
          </label>
        })}
      </div>
      {!start && info && <div className="mt-3 rounded bg-white p-3" aria-live="polite">
        Peso volumétrico {kg(info.volume)} · Peso de referência NextExpress <strong>{kg(info.chargeable)}</strong>
        <p className="text-xs text-gray-600">Maior entre peso real e volume em cm³ dividido por 6 000. A tarifa e os escalões dependem do serviço.</p>
        {info.bulky && <p className="mt-2 font-semibold text-amber-900">Confirme a aceitação antes de prometer a entrega. Pode haver suplemento de 67,50 € por volume mais IVA.</p>}
        {info.chargeable > 5 && <p>Ilhas — confirme o transporte marítimo acima de 5 kg para os Açores e 20 kg para a Madeira.</p>}
      </div>}
    </div>)}
    <div aria-live="polite" className="mt-3 space-y-2">
      {[next, ctt].map((quote, i) => {
        if (quote == null || collected == null || packing == null || [4,5+i,7].some(k => /[.,]\d{3}/.test(values[k]))) return null
        const { total, gap } = compareCosts(collected, quote, packing)
        return <p key={i} className="rounded bg-white p-3"><strong>{i ? 'CTT' : 'NextExpress'} · {formatPrice(total)}</strong> com embalagem · {gap < 0 ? 'A loja suporta ' + formatPrice(-gap) : gap === 0 ? 'Custo coberto' : 'Restam ' + formatPrice(gap) + ' dos portes cobrados'}</p>
      })}
    </div>
    <h3 className="mt-5 font-medium">3. Confirme e prepare a recolha</h3>
    <p>Confirme a cobertura para peças frágeis ou de valor e a janela de recolha das 15h às 17h. Emita a etiqueta no portal escolhido, guarde o código de seguimento e marque a encomenda como enviada só após a entrega à transportadora.</p>
    <p className="mt-3 text-xs">Esta simulação é local. Não cria envios nem altera os portes da loja.</p>
    <div className="mt-3 flex flex-wrap gap-4 underline">
      <a href="https://nextexpress.pt/academia/" target="_blank" rel="noopener noreferrer">Guia NextExpress</a>
      <a href="https://nextexpress.pt/termos-e-condicoes/" target="_blank" rel="noopener noreferrer">Condições NextExpress</a>
      <a href="https://www.ctt.pt/particulares/enviar/para-portugal/encomendas-expresso/expresso-em-dois-dias" target="_blank" rel="noopener noreferrer">CTT em Dois Dias</a>
    </div>
  </details>
}
