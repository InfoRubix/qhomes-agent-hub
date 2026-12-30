'use client';
// "My deals" tab: this year's totals and every deal I am part of.
import { fmtDate, today } from '@/lib/dates';
import { rmTxt } from '@/lib/listings';
import { shareOf } from '@/lib/deals';

export default function MyDeals({ deals, email, onNew, onOpen }) {
  const yr = today().slice(0, 4);
  const mine = deals || [];
  const y = mine.filter((d) => d.d.startsWith(yr) && d.cat !== 'Rental');
  const value = y.reduce((s, d) => s + d.price * shareOf(d, email) / 100, 0);
  const comm = mine.filter((d) => d.agent === email && d.d.startsWith(yr)).reduce((s, d) => s + (d.comm || 0), 0);
  return (
    <div className="card">
      <div className="hd"><h3>My deals</h3><button type="button" className="btn gold" id="dealNew" onClick={onNew}>+ Record a deal</button></div>
      <div className="grid g3" style={{ marginBottom: 12 }}>
        <div className="card tile"><div className="k">Deals in {yr}</div><div className="v num">{y.length}</div></div>
        <div className="card tile"><div className="k">My sales value {yr}</div><div className="v num">{rmTxt(value)}</div></div>
        <div className="card tile"><div className="k">My commission {yr}</div><div className="v num">{rmTxt(comm)}</div></div>
      </div>
      {deals === null ? <p className="muted" style={{ margin: 0 }}>Loading…</p> : mine.length ? (
        <>
          <div className="tablewrap"><table>
            <thead><tr><th>Date</th><th>Property</th><th>Type</th><th className="num">Price</th><th>Co-broke</th><th className="num">Commission</th></tr></thead>
            <tbody>
              {mine.map((d) => {
                const own = d.agent === email;
                return (
                  <tr key={d.id} data-dealopen={d.id} style={own ? { cursor: 'pointer' } : undefined} onClick={own ? () => onOpen(d) : undefined}>
                    <td className="num" style={{ whiteSpace: 'nowrap' }}>{fmtDate(d.d)}</td>
                    <td><b>{d.t}</b></td><td>{d.cat}</td>
                    <td className="num">{rmTxt(d.price)}{d.cat === 'Rental' ? '/mo' : ''}</td>
                    <td className="small">{d.cw ? (own ? d.cwName : d.agentName) + ' · you ' + shareOf(d, email) + '%' : '—'}</td>
                    <td className="num">{own && d.comm ? rmTxt(d.comm) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
          <p className="small muted" style={{ margin: '8px 0 0' }}>Tap a deal you recorded to change or delete it. Co-broke deals count for both agents by their share.</p>
        </>
      ) : <p className="muted" style={{ margin: 0 }}>No deals recorded yet. Marking a listing as Sold asks you to record it, or use + Record a deal (for project sales too).</p>}
    </div>
  );
}
