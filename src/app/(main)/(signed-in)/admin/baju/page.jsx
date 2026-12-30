'use client';
// /admin/baju: HQ (Media team) sees baju orders the team leaders sent, and moves them to
// Printing and Ready to collect. Agents see the status on their Card & baju page.
import { useToast } from '@/components/Toast';
import { today } from '@/lib/dates';
import { downloadBlob } from '@/lib/qr';
import { BAJU_STEPS, bajuStep, useMediaBaju } from '@/lib/requests';

export default function BajuOrdersPage() {
  const toast = useToast();
  const list = useMediaBaju();
  if (!list) return <div className="muted" style={{ padding: 24 }}>Loading…</div>;
  const rows = [...list].sort((a, b) => a.st - b.st || b.at - a.at);
  const todo = rows.filter((b) => b.st < 4);
  const fresh = rows.filter((b) => b.st === 2).length;
  const csv = () => {
    const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const lines = [['Agent', 'Team', 'Size', 'Quantity', 'Name on back', 'Status'], ...todo.map((b) => [b.whoName, b.team, b.size, b.qty, b.name, BAJU_STEPS[b.st]])];
    downloadBlob('QHomes-baju-orders-' + today() + '.csv', new Blob(['\ufeff' + lines.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' }));
    toast('Order list downloaded. Open it in Excel.');
  };
  const next = async (b) => {
    const st = Math.min(4, b.st + 1);
    try { await bajuStep(b, st); toast(String(b.whoName).split(' ')[0] + "'s baju: " + BAJU_STEPS[st] + '.'); } catch (e) { toast(e.message); }
  };
  return (
    <div className="card">
      <div className="hd"><h3>Baju orders</h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className={'chip num ' + (fresh ? 'warn' : 'good')}>{fresh} new</span>
          {todo.length > 0 && <button type="button" className="btn sm" id="bjCsv" onClick={csv}>Download list for the printer (CSV)</button>}
        </div>
      </div>
      <p className="small muted" style={{ marginTop: 0 }}>Orders appear here after the team leader approves them and sends them to Media. Update the status as the shirts are printed; agents see it on their Card &amp; baju page.</p>
      {rows.length ? (
        <div className="tablewrap"><table>
          <thead><tr><th>Agent</th><th>Size</th><th className="num">Qty</th><th>Name on back</th><th>Status</th><th className="act"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{rows.map((b) => (
            <tr key={b.id}>
              <td><b>{b.whoName}</b><div className="small muted">{b.team}</div></td>
              <td>{b.size}</td><td className="num">{b.qty}</td><td>{b.name}</td>
              <td><span className={'chip ' + (b.st === 4 ? 'good' : b.st === 3 ? 'info' : 'warn')}>{BAJU_STEPS[b.st]}</span></td>
              <td className="act">{b.st < 4 && <button type="button" className="btn sm primary" data-bjst={b.id} onClick={() => next(b)}>{b.st === 2 ? 'Mark printing' : 'Mark ready to collect'}</button>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="muted" style={{ margin: 0 }}>No baju orders yet.</p>}
    </div>
  );
}
