import { Clock, Camera, FileText, TrendingDown, TrendingUp, Minus, AlertTriangle, Wrench } from 'lucide-react';
import { computeListingInsights } from '../utils/webmotors/insights.js';

const STATUS_STYLES = {
  normal: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
  ok: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
  presente: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
  abaixo: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800',
  na_fipe: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
  atencao: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
  poucas: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
  acima: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800',
  alerta: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800',
  muito_poucas: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800',
  ausente: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800',
  sem_fipe: 'text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
  desconhecido: 'text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
};

function StatusBadge({ status, label }) {
  const cls = STATUS_STYLES[status] || STATUS_STYLES.desconhecido;
  return (
    <span className={`inline-flex items-center text-[10px] font-medium rounded-full px-2 py-0.5 border ${cls}`}>
      {label}
    </span>
  );
}

function FipeIcon({ status }) {
  if (status === 'abaixo') return <TrendingDown size={12} />;
  if (status === 'acima') return <TrendingUp size={12} />;
  return <Minus size={12} />;
}

function QualityBlock({ title, icon, children, badge }) {
  return (
    <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/30 p-3 flex flex-col gap-1.5 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
          {icon}
          {title}
        </div>
        {badge}
      </div>
      {children}
    </div>
  );
}

function RevisoesBadges({ revisoes, historicoDerivadoLabel, compact = false }) {
  const { agendaDoCarro, concessionaria } = revisoes || {};
  if (!agendaDoCarro && !concessionaria && !historicoDerivadoLabel) return null;

  const chipCls = compact
    ? 'text-[10px] font-medium rounded-full px-2 py-0.5 border'
    : 'text-xs font-medium rounded-full px-2.5 py-1 border';

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${compact ? '' : 'mt-1'}`}>
      {concessionaria && (
        <span
          className={`inline-flex items-center gap-1 ${chipCls} ${STATUS_STYLES.ok}`}
          title="Badge Webmotors: revisões na concessionária"
        >
          <Wrench size={compact ? 10 : 12} />
          Concessionária
        </span>
      )}
      {agendaDoCarro && (
        <span
          className={`inline-flex items-center gap-1 ${chipCls} ${STATUS_STYLES.atencao}`}
          title="Badge Webmotors: revisões pela agenda do carro"
        >
          <Wrench size={compact ? 10 : 12} />
          Agenda do carro
        </span>
      )}
      {historicoDerivadoLabel && (
        <span
          className={`inline-flex items-center gap-1 ${chipCls} text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700`}
          title="Nível derivado para o pilar Histórico do rating"
        >
          Rating: {historicoDerivadoLabel}
        </span>
      )}
    </div>
  );
}

function CompactBadges({ insights }) {
  const { qualidade, fipeDeltaPercent, diasNoAr, tempoNoArFormatted, qtdeFotos, temDescricao } = insights;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
      {fipeDeltaPercent != null && (
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-semibold rounded-full px-2 py-0.5 border ${
            STATUS_STYLES[qualidade.fipe] || STATUS_STYLES.sem_fipe
          }`}
          title={`FIPE: ${insights.formatted.fipe} · Anúncio: ${insights.formatted.precoAnunciado}`}
        >
          <FipeIcon status={qualidade.fipe} />
          {fipeDeltaPercent > 0 ? `+${fipeDeltaPercent}%` : fipeDeltaPercent < 0 ? `${fipeDeltaPercent}%` : 'na FIPE'}
        </span>
      )}
      {diasNoAr != null && tempoNoArFormatted && (
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-medium rounded-full px-2 py-0.5 border ${
            STATUS_STYLES[qualidade.tempoNoAr] || STATUS_STYLES.desconhecido
          }`}
          title={`Publicado em ${insights.createdDateFormatted} (${diasNoAr} dias)`}
        >
          <Clock size={10} />
          {tempoNoArFormatted}
        </span>
      )}
      <span
        className={`inline-flex items-center gap-1 text-[10px] font-medium rounded-full px-2 py-0.5 border ${
          STATUS_STYLES[qualidade.fotos] || STATUS_STYLES.poucas
        }`}
        title={`${qtdeFotos} foto(s) no anúncio`}
      >
        <Camera size={10} />
        {qtdeFotos}
      </span>
      <span
        className={`inline-flex items-center gap-1 text-[10px] font-medium rounded-full px-2 py-0.5 border ${
          STATUS_STYLES[qualidade.descricao] || STATUS_STYLES.ausente
        }`}
        title={temDescricao ? 'Anúncio com descrição detalhada' : 'Anúncio sem descrição'}
      >
        <FileText size={10} />
        {temDescricao ? 'Txt' : '—'}
      </span>
      </div>
      <RevisoesBadges
        revisoes={insights.revisoes}
        historicoDerivadoLabel={insights.historicoDerivadoLabel}
        compact
      />
    </div>
  );
}

/**
 * @param {{ dadosAnuncio: object|null, mode?: 'compact'|'expanded', showAlerts?: boolean }} props
 */
export default function ListingInsightsPreview({ dadosAnuncio, mode = 'expanded', showAlerts = true }) {
  const insights = computeListingInsights(dadosAnuncio);
  if (!insights) return null;

  if (mode === 'compact') {
    return <CompactBadges insights={insights} />;
  }

  const { qualidade, labels, formatted, fipeDeltaPercent } = insights;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <QualityBlock
          title="FIPE"
          icon={<FipeIcon status={qualidade.fipe} />}
          badge={<StatusBadge status={qualidade.fipe} label={labels.fipe} />}
        >
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{formatted.fipe}</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Anúncio: {formatted.precoAnunciado}
            {fipeDeltaPercent != null && (
              <span className={fipeDeltaPercent > 0 ? ' text-rose-600 dark:text-rose-400' : ' text-emerald-600 dark:text-emerald-400'}>
                {' '}({fipeDeltaPercent > 0 ? '+' : ''}{fipeDeltaPercent}%)
              </span>
            )}
          </p>
        </QualityBlock>

        <QualityBlock
          title="Tempo no ar"
          icon={<Clock size={12} />}
          badge={<StatusBadge status={qualidade.tempoNoAr} label={labels.tempoNoAr} />}
        >
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {insights.tempoNoArFormatted || '—'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">desde {insights.createdDateFormatted}</p>
        </QualityBlock>

        <QualityBlock
          title="Fotos"
          icon={<Camera size={12} />}
          badge={<StatusBadge status={qualidade.fotos} label={labels.fotos} />}
        >
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{insights.qtdeFotos} fotos</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {qualidade.fotos === 'muito_poucas' ? 'Pouca transparência visual' : 'Galeria do anúncio'}
          </p>
        </QualityBlock>

        <QualityBlock
          title="Descrição"
          icon={<FileText size={12} />}
          badge={<StatusBadge status={qualidade.descricao} label={labels.descricao} />}
        >
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {insights.temDescricao ? 'Com texto' : 'Sem texto'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {insights.temDescricao
              ? 'Vendedor descreveu o veículo'
              : 'Anúncios bons costumam detalhar revisões e estado'}
          </p>
        </QualityBlock>
      </div>

      {(insights.revisoes?.agendaDoCarro || insights.revisoes?.concessionaria) && (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/30 p-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-2">
            <Wrench size={12} />
            Revisões (Webmotors)
          </div>
          <RevisoesBadges
            revisoes={insights.revisoes}
            historicoDerivadoLabel={insights.historicoDerivadoLabel}
          />
          {!insights.revisoes.concessionaria && insights.revisoes.agendaDoCarro && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2">
              Agenda do carro indica cronograma seguido — confirme NFs e carimbos da rede autorizada.
            </p>
          )}
        </div>
      )}

      {showAlerts && insights.alertas.length > 0 && (
        <div className="space-y-1.5">
          {insights.alertas.map((alerta, i) => (
            <div
              key={i}
              className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 text-xs text-amber-800 dark:text-amber-300"
            >
              <AlertTriangle size={12} className="shrink-0 mt-0.5" />
              <span>{alerta}</span>
            </div>
          ))}
        </div>
      )}

      {(insights.versao || insights.vendedor?.nome) && (
        <div className="text-xs text-zinc-500 dark:text-zinc-400 space-y-0.5 pt-1 border-t border-zinc-100 dark:border-zinc-800">
          {insights.versao && <p><span className="font-medium text-zinc-600 dark:text-zinc-300">Versão:</span> {insights.versao}</p>}
          {insights.vendedor?.nome && (
            <p>
              <span className="font-medium text-zinc-600 dark:text-zinc-300">Vendedor:</span>{' '}
              {insights.vendedor.nome}
              {insights.vendedor.cidade ? ` · ${insights.vendedor.cidade}` : ''}
            </p>
          )}
          {insights.optionals.length > 0 && (
            <p><span className="font-medium text-zinc-600 dark:text-zinc-300">Opcionais:</span> {insights.optionals.slice(0, 6).join(', ')}{insights.optionals.length > 6 ? '…' : ''}</p>
          )}
        </div>
      )}
    </div>
  );
}
