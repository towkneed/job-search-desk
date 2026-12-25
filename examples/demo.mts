// Fictional examples only. Dates move with the demo rather than going stale.
import { job, interview, type Job } from '../web/lib/model';

function day(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('sv-SE');
}

export function demoJobs(): Job[] {
  const roles = [['Juniper Relay', 'Integration Architect', 'Interview', 'Prepare an example of an ERP migration.'], ['Blue Finch Labs', 'AI Solutions Engineer', 'Interview', 'Write down the panel’s feedback.'], ['Fieldglass Orchard', 'Platform Engineer', 'Applied', 'Follow up on the platform reliability role.'], ['Oriole Station', 'Cloud Architect', 'Submitted', 'Confirm the recruiter received the portfolio.'], ['Ember Atlas', 'Data Engineer', 'Lead', 'Review the data quality case study.'], ['Pinecone Ferry', 'Systems Analyst', 'Lead', ''], ['Maple Lantern', 'Engineering Lead', 'Closed', ''], ['Northwind Kites', 'Staff Engineer', 'Applied', '']];
  return roles.map(([company, role, stage, next], index) => {
    const id = 'DEMO-' + String(index + 1).padStart(3, '0');
    const meetings = index === 0 ? [{
      date: day(1),
      status: 'Scheduled',
      label: 'Architecture review'
    }] : index === 1 ? [{
      date: day(-1),
      status: 'Completed',
      label: 'Technical panel',
      notes: 'The panel asked about latency and cost.'
    }] : index === 6 ? [{
      date: day(-5),
      status: 'Completed',
      label: 'Design interview',
      lesson: 'Lead with the constraint that changed the design.',
      practice: 'Explain the cost trade-off in 60 seconds.',
      topic: 'Decision making'
    }] : [];
    return job.parse({
      id,
      company,
      role,
      stage,
      next,
      rev: 1,
      priority: index < 3,
      follow: next ? day(index) : '',
      contact: index === 0 ? 'Riley Example' : '',
      email: index === 0 ? 'riley@example.org' : '',
      resume: index < 2 ? 'Platform portfolio v2' : '',
      source: index === 4 ? 'https://example.org/roles/demo' : '',
      interviews: meetings.map(m => interview.parse({
        ...m,
        id: id + '-01',
        time: '10:30'
      })),
      history: [{
        at: day(-7),
        event: 'Added to demo'
      }]
    });
  });
}
