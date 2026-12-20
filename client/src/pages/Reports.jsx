import React from 'react';
import { RemotePanel } from '../components/RemotePanel';
import { dateTime } from '../api';
import { activityRows, donationRows, csv } from '../reports';

function download(name, rows) {
  const file = new Blob(['\uFEFF', csv(rows)], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'foodbridge-' + name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Reports(props) {
  return <RemotePanel {...props} path="/admin/activity">{({ activity, donations }) =>
    <section className="panel">
      <div className="section-heading">
        <h2>Recent activity</h2>
        <div className="report-buttons">
          <button className="secondary" disabled={!activity.length}
            onClick={() => download('activity', activityRows(activity))}>Activity CSV</button>
          <button className="primary" disabled={!donations.length}
            onClick={() => download('donations', donationRows(donations))}>Donations CSV</button>
        </div>
      </div>
      {!activity.length ? <p>No activity yet.</p> :
        <div className="table-wrap"><table>
          <thead><tr><th>Time</th><th>Subject</th><th>Action</th><th>By</th><th>Details</th></tr></thead>
          <tbody>{activity.map(row => <tr key={row.eventId}>
            <td>{dateTime(row.at)}</td><td>{row.subject}</td><td>{row.action}</td>
            <td>{row.actorName}</td><td>{row.detail || '-'}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  }</RemotePanel>;
}
