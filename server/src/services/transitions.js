/**
 * Who may move an application, and where to. Anything not listed here is refused.
 *
 *   applied → under_review → shortlisted → offered → accepted → approved → completed
 *                (recruiter)                 (student)   (faculty)
 */
export const TRANSITIONS = {
  recruiter: {
    applied: ['under_review', 'shortlisted', 'rejected'],
    under_review: ['shortlisted', 'rejected'],
    shortlisted: ['offered', 'rejected'],
  },
  student: {
    applied: ['withdrawn'],
    under_review: ['withdrawn'],
    shortlisted: ['withdrawn'],
    offered: ['accepted', 'withdrawn'],
  },
  faculty: {
    accepted: ['approved', 'declined'],
    approved: ['completed'],
  },
  admin: {},
};

export const nextSteps = (role, status) => TRANSITIONS[role]?.[status] ?? [];
