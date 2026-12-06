import type { Metadata } from "next"
import { loadSite } from "@/lib/queries/site"

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como a DB Barbearia trata os dados pessoais informados no agendamento.",
  alternates: { canonical: "/privacidade" },
}

export default async function PrivacidadePage() {
  const { settings: s, whatsapp, address } = await loadSite()
  const name = s?.name ?? "DB Barbearia"
  const contact = s?.privacy_contact || s?.email
  return (
    <article className="mx-auto max-w-3xl px-4 pt-28 pb-20 sm:px-6 [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:mt-1.5 [&_p]:mt-3 [&_p]:text-muted-foreground [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:text-muted-foreground">
      <p className="!mt-0 text-xs font-medium tracking-[0.25em] !text-gold uppercase">LGPD</p>
      <h1 className="mt-3 text-4xl font-semibold">Política de privacidade</h1>
      <p>
        Esta política explica como a {name}{address ? ` (${address})` : ""} trata os dados pessoais de quem agenda um horário pelo site,
        de acordo com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
      </p>

      <h2>Quais dados coletamos</h2>
      <ul>
        <li>Nome e número de celular, informados por você no agendamento.</li>
        <li>Serviço, data e horário escolhidos, e o histórico dos seus atendimentos.</li>
        <li>Observações registradas pela barbearia para personalizar o atendimento (por exemplo, preferências de corte).</li>
      </ul>
      <p>O site não usa cookies de publicidade nem ferramentas de rastreamento. Cookies técnicos são usados apenas na área restrita do proprietário.</p>

      <h2>Para que usamos</h2>
      <ul>
        <li>Reservar, confirmar, remarcar ou cancelar o seu horário.</li>
        <li>Entrar em contato sobre o seu agendamento, inclusive pelo WhatsApp.</li>
        <li>Manter o histórico de atendimentos e os registros financeiros da barbearia.</li>
      </ul>
      <p>O tratamento se baseia no seu consentimento, dado ao marcar a caixa de aceite, e na execução do serviço que você solicitou. Não vendemos nem cedemos seus dados para marketing de terceiros.</p>

      <h2>Onde os dados ficam</h2>
      <p>
        Os dados são armazenados em provedores de infraestrutura em nuvem contratados para hospedar o site e o banco de dados, com acesso
        restrito ao proprietário da barbearia mediante login. O registro interno de ações do sistema não guarda dados pessoais.
      </p>

      <h2>Por quanto tempo</h2>
      <p>Mantemos os dados enquanto houver relacionamento com a barbearia ou enquanto forem necessários para cumprir obrigações legais. Depois disso, ou a seu pedido, eles são anonimizados: nome e telefone são apagados e restam apenas números agregados.</p>

      <h2>Seus direitos</h2>
      <p>Você pode pedir a qualquer momento acesso, correção ou exclusão dos seus dados, ou revogar o consentimento. Basta entrar em contato pelos canais abaixo.</p>

      <h2>Contato</h2>
      <ul>
        {contact && <li>E-mail: {contact}</li>}
        {whatsapp && <li><a href={whatsapp} target="_blank" rel="noopener" className="inline-flex min-h-10 items-center text-gold-light underline underline-offset-4">WhatsApp da barbearia</a></li>}
        {!contact && !whatsapp && <li>Fale diretamente com a barbearia.</li>}
      </ul>
      <p className="!mt-10 text-xs">Última atualização: dezembro de 2026.</p>
    </article>
  )
}
