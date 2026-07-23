import { cn } from '../../lib/cn';
import type { ShippingQuote } from '../../types';

const ZONE_TONE: Record<ShippingQuote['zone'], string> = {
  A: 'bg-stock-ok-soft text-stock-ok',
  B: 'bg-stock-low-soft text-stock-low',
  C: 'bg-signal-50 text-signal-700',
};

/** One of the three weight figures, with the winning one (billable) called out. */
function WeightStat({
  label,
  valueKg,
  isBillable,
}: {
  label: string;
  valueKg: number;
  isBillable: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1 rounded-md border px-3 py-2.5',
        isBillable ? 'border-signal-500 bg-signal-50' : 'border-rule bg-paper/60',
      )}
    >
      <span className={cn('eyebrow', isBillable && 'text-signal-700')}>{label}</span>
      <span className={cn('tabular text-lg font-semibold', isBillable ? 'text-signal-700' : 'text-ink-800')}>
        {valueKg.toLocaleString()} kg
      </span>
      {isBillable && <span className="text-[0.6875rem] font-medium text-signal-600">Billed</span>}
    </div>
  );
}

export function ShippingQuoteResult({ quote }: { quote: ShippingQuote }) {
  const winner = quote.candidatesConsidered[0];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="tabular text-xs text-ink-400">{quote.orderId}</p>
          <p className="mt-0.5 text-sm text-ink-800">
            Shipping to <span className="tabular font-medium">{quote.destinationPincode}</span> —{' '}
            {quote.distanceKm.toLocaleString()} km estimated
          </p>
        </div>
        <span
          className={cn(
            'inline-flex items-center rounded px-2 py-0.5 text-[0.6875rem] font-semibold',
            ZONE_TONE[quote.zone],
          )}
        >
          Zone {quote.zone} — {quote.zoneLabel}
        </span>
      </div>

      <div>
        <p className="eyebrow mb-2">Billable weight</p>
        <div className="grid grid-cols-3 gap-2">
          <WeightStat
            label="Actual"
            valueKg={quote.totalActualWeightKg}
            isBillable={quote.billableWeightKg === quote.totalActualWeightKg}
          />
          <WeightStat
            label="Volumetric"
            valueKg={quote.totalVolumetricWeightKg}
            isBillable={
              quote.billableWeightKg === quote.totalVolumetricWeightKg &&
              quote.totalVolumetricWeightKg > quote.totalActualWeightKg
            }
          />
          <WeightStat label="Billable" valueKg={quote.billableWeightKg} isBillable />
        </div>
      </div>

      <div>
        <p className="eyebrow mb-2">Selected route</p>
        <div className="overflow-hidden rounded-md border border-rule">
          {quote.vehicles.map((vehicle) => (
            <div key={vehicle.vehicleType} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
              <div>
                <p className="font-medium text-ink-900">
                  {vehicle.vehicleLabel}
                  {vehicle.count > 1 && <span className="tabular text-ink-500"> × {vehicle.count}</span>}
                </p>
                <p className="text-xs text-ink-400">
                  {quote.strategy === 'split'
                    ? `~${vehicle.weightKgPerVehicle.toLocaleString()} kg per vehicle`
                    : `${vehicle.weightKgPerVehicle.toLocaleString()} kg, ${vehicle.volumeM3PerVehicle} m³`}
                </p>
              </div>
              <p className="tabular text-lg font-semibold text-ink-900">
                {quote.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
          ))}

          <div className="grid grid-cols-3 gap-3 border-t border-rule bg-paper/60 px-3 py-2 text-xs">
            <div>
              <p className="text-ink-400">Base</p>
              <p className="tabular font-medium text-ink-700">{quote.vehicles[0]?.baseCost}</p>
            </div>
            <div>
              <p className="text-ink-400">Distance</p>
              <p className="tabular font-medium text-ink-700">{quote.vehicles[0]?.distanceCost}</p>
            </div>
            <div>
              <p className="text-ink-400">Weight surcharge</p>
              <p className="tabular font-medium text-ink-700">{quote.vehicles[0]?.weightSurcharge}</p>
            </div>
          </div>
        </div>
      </div>

      {quote.candidatesConsidered.length > 1 && (
        <div>
          <p className="eyebrow mb-2">Options considered</p>
          <ul className="overflow-hidden rounded-md border border-rule">
            {quote.candidatesConsidered.map((candidate) => {
              const isWinner = candidate.vehicleType === winner?.vehicleType;
              return (
                <li
                  key={candidate.vehicleType}
                  className={cn(
                    'flex items-center justify-between gap-3 border-b border-rule/70 px-3 py-2 text-sm last:border-0',
                    isWinner && 'bg-signal-50',
                  )}
                >
                  <span className={cn('text-ink-700', isWinner && 'font-semibold text-signal-700')}>
                    {candidate.vehicleLabel}
                    {candidate.count > 1 && ` × ${candidate.count}`}
                    {isWinner && ' — selected'}
                  </span>
                  <span className="tabular text-ink-600">{candidate.totalCost.toLocaleString()}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div>
        <p className="eyebrow mb-2">Why this route</p>
        <ul className="flex flex-col gap-1.5">
          {quote.breakdown.map((line, index) => (
            <li key={index} className="flex gap-2 text-sm text-ink-600">
              <span className="text-ink-300">·</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="eyebrow mb-2">Items shipped</p>
        <ul className="overflow-hidden rounded-md border border-rule">
          <li className="grid grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-rule bg-paper/60 px-3 py-2">
            <span className="eyebrow">Product</span>
            <span className="eyebrow text-right">Qty</span>
            <span className="eyebrow text-right">Actual</span>
            <span className="eyebrow text-right">Volumetric</span>
          </li>
          {quote.lines.map((line) => (
            <li
              key={line.sku}
              className="grid grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-rule/70 px-3 py-2 text-sm last:border-0"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-ink-800">{line.productName}</span>
                <span className="tabular text-xs text-ink-400">{line.sku}</span>
              </span>
              <span className="tabular w-10 text-right text-ink-600">{line.quantity}</span>
              <span className="tabular w-16 text-right text-ink-600">{line.actualWeightKg} kg</span>
              <span className="tabular w-16 text-right text-ink-600">{line.volumetricWeightKg} kg</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
