import React from 'react';
import {
  MessageCircle,
  ArrowRight,
  Tablet,
  ShieldCheck,
  QrCode,
  Users,
  Check,
} from 'lucide-react';

const ADMIN_WHATSAPP_NUMBER = '5512997759925';

function buildWhatsAppLink(text: string): string {
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

const PLANS = [
  {
    name: 'Essencial',
    audience: 'Para condomínios menores',
    price: '129',
    limits: 'Até 4 blocos · Até 80 unidades',
    features: [
      'Totem exclusivo travado por PIN',
      'Painel da portaria ao vivo',
      'WhatsApp próprio conectado via QR Code',
      'Timer automático de 30s para resposta',
    ],
    featured: false,
  },
  {
    name: 'Profissional',
    audience: 'Ideal para a maioria dos condomínios',
    price: '199',
    limits: 'Até 12 blocos · Até 250 unidades',
    features: [
      'Tudo do plano Essencial',
      'Editor de contatos e edição rápida em lote',
      'Personalização completa de nomes de blocos e APs',
      'Implantação assistida pelo administrador',
    ],
    featured: true,
  },
  {
    name: 'Enterprise',
    audience: 'Para grandes residenciais e clubes',
    price: '349',
    limits: 'Até 16 blocos · Unidades ilimitadas',
    features: [
      'Tudo do plano Profissional',
      'Múltiplos pontos de acesso na portaria',
      'Suporte prioritário direto no WhatsApp',
      'Configuração inicial da base de moradores',
    ],
    featured: false,
  },
];

export const HomeOverview: React.FC = () => {
  const mainContactUrl = buildWhatsAppLink(
    'Olá! Gostaria de conhecer o sistema PortaFácil e ativar para o meu condomínio.'
  );

  return (
    <div className="flex-1 bg-slate-50 text-slate-900 w-full">
      {/* 1. HERO SECTION */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs sm:text-sm font-semibold text-blue-600">
              Gestão de entregas e delivery para condomínios
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1] text-balance">
              Entregas organizadas na portaria, aviso automático no WhatsApp.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              O entregador seleciona o bloco e o apartamento no tablet da entrada, o morador recebe o link no WhatsApp e responde em até 30 segundos se está descendo ou se pode deixar na portaria.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
              <a
                href={mainContactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base transition-colors"
              >
                <MessageCircle className="w-5 h-5 shrink-0" />
                <span>Falar com o administrador no WhatsApp</span>
              </a>
              <a
                href="#planos"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-slate-700 hover:text-slate-950 transition-colors"
              >
                <span>Ver planos</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Live operational preview */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs text-slate-500">Painel ao vivo da portaria</p>
                  <p className="text-sm font-bold text-slate-900">
                    Confirmações em tempo real
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  WhatsApp integrado
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      G-34
                    </span>
                    <span className="text-xs text-slate-500 ml-2">Delivery · 18:03</span>
                  </div>
                  <span className="text-xs font-bold text-blue-600">Morador descendo</span>
                </div>

                <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      B-11
                    </span>
                    <span className="text-xs text-slate-500 ml-2">Entrega · 18:05</span>
                  </div>
                  <span className="text-xs font-bold text-amber-700">Deixar na portaria</span>
                </div>

                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      A-04
                    </span>
                    <span className="text-xs text-slate-500 ml-2">Link enviado no WhatsApp</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                    Timer 30s
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW IT WORKS */}
      <section
        id="como-funciona"
        className="border-t border-slate-200 bg-white py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10 space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Fluxo direto em três etapas
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Menos interfone tocando, menos fila de entregadores e controle claro de tudo que fica na guarita.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-mono font-bold text-blue-600">01. Totem na entrada</p>
              <h3 className="text-lg font-bold text-slate-900">Sem cadastro de entregador</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                O tablet fica travado direto nos blocos do condomínio. Em poucos toques o entregador escolhe o apartamento e avisa o morador.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-mono font-bold text-blue-600">02. Resposta em 30s</p>
              <h3 className="text-lg font-bold text-slate-900">WhatsApp automático</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                O morador recebe um link direto no WhatsApp para responder se está descendo ou se autoriza deixar na portaria. Sem resposta em 30 segundos, fica definido portaria.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-mono font-bold text-blue-600">03. Painel da portaria</p>
              <h3 className="text-lg font-bold text-slate-900">Baixa organizada</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                O porteiro acompanha tudo ao vivo em seu ambiente exclusivo e marca como retirada apenas as encomendas deixadas na portaria.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CAPABILITIES */}
      <section id="recursos" className="border-t border-slate-200 bg-slate-50 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Ambiente exclusivo para cada condomínio
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Cada condomínio opera de forma isolada, com seus próprios blocos, apartamentos, links e WhatsApp da portaria.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-3">
              <Tablet className="w-5 h-5 text-blue-600" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Totem travado por PIN
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tela dedicada para tablet na entrada, exibindo os blocos, apartamentos e a lista ao vivo das entregas em andamento sem menu de navegação.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-3">
              <QrCode className="w-5 h-5 text-emerald-600" />
              <h3 className="text-lg font-extrabold text-slate-900">
                WhatsApp da portaria via QR Code
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                A própria portaria conecta seu WhatsApp escaneando o QR Code dentro do painel. Os moradores não precisam instalar aplicativo nem escanear nada.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-3">
              <Users className="w-5 h-5 text-blue-600" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Editor rápido de moradores e contatos
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Atualize nomes de blocos, números de apartamentos e WhatsApp dos moradores em lote ou individualmente em segundos.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-3">
              <ShieldCheck className="w-5 h-5 text-slate-900" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Implantação rápida e assistida
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Nosso administrador cria o ambiente personalizado do seu condomínio e entrega os links prontos para o tablet e para a guarita.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. PRICING PLANS */}
      <section id="planos" className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Planos para o tamanho do seu condomínio
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Sem taxa de instalação complicada. Fale com o administrador para ativar o ambiente do seu condomínio hoje mesmo.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PLANS.map((plan) => {
              const planWhatsAppUrl = buildWhatsAppLink(
                `Olá! Tenho interesse no plano ${plan.name} do PortaFácil para o meu condomínio.`
              );
              return (
                <div
                  key={plan.name}
                  className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-6 border ${
                    plan.featured
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-900 border-slate-200'
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      <p
                        className={`text-xs font-semibold ${
                          plan.featured ? 'text-blue-400' : 'text-blue-600'
                        }`}
                      >
                        {plan.audience}
                      </p>
                      <h3 className="text-xl font-extrabold mt-1">{plan.name}</h3>
                    </div>

                    <div className="flex items-baseline gap-1">
                      <span className="text-sm font-semibold opacity-75">R$</span>
                      <span className="text-4xl font-extrabold font-mono tabular-nums">
                        {plan.price}
                      </span>
                      <span className="text-xs opacity-75">/mês</span>
                    </div>

                    <p
                      className={`text-xs font-mono pb-4 border-b ${
                        plan.featured
                          ? 'text-slate-300 border-slate-800'
                          : 'text-slate-600 border-slate-200'
                      }`}
                    >
                      {plan.limits}
                    </p>

                    <ul className="space-y-2.5 text-sm">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              plan.featured ? 'text-emerald-400' : 'text-emerald-600'
                            }`}
                          />
                          <span className={plan.featured ? 'text-slate-200' : 'text-slate-700'}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <a
                    href={planWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${
                      plan.featured
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Contratar pelo WhatsApp</span>
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. DIRECT ADMIN WHATSAPP CTA */}
      <section className="border-t border-slate-200 bg-slate-50 py-14 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
            Quer ativar o PortaFácil no seu condomínio?
          </h2>
          <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
            Converse diretamente com o administrador do sistema pelo WhatsApp para tirar dúvidas, ver uma demonstração e liberar o acesso exclusivo da sua portaria.
          </p>
          <div className="pt-1">
            <a
              href={mainContactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base transition-colors"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              <span>Contatar administrador no WhatsApp</span>
            </a>
          </div>
        </div>
      </section>

      {/* 6. QUIET FOOTER (NO SUPER ADMIN ACCESS) */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">PortaFácil Entregas</span>
          <div className="flex items-center gap-6">
            <a href="#como-funciona" className="hover:text-slate-900">
              Como funciona
            </a>
            <a href="#recursos" className="hover:text-slate-900">
              Recursos
            </a>
            <a href="#planos" className="hover:text-slate-900">
              Planos
            </a>
            <a
              href={mainContactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-emerald-700 font-semibold text-slate-700"
            >
              WhatsApp Comercial
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
