/* Static mock data for the UI reference pages. Plain JS global so pages open from file:// with no fetch. */
(function () {
  var depts = ['Engineering', 'Finance', 'Human Resources', 'Operations', 'Sales', 'Marketing'];
  var roles = [['SE-II', 'Software Engineer II'], ['QA-L2', 'QA Analyst'], ['FA-03', 'Finance Analyst'], ['HRBP', 'HR Business Partner'], ['OP-MGR', 'Operations Manager'], ['SL-EX', 'Sales Executive'], ['DV-LD', 'DevOps Lead'], ['UX-DS', 'UX Designer']];
  var wsStatus = ['Open', 'In Progress', 'On Hold', 'Closed', 'Pending Approval'];
  var recTypes = ['Internal', 'External', 'Internal', 'External'];
  var reqs = [];
  for (var i = 0; i < 26; i++) {
    var r = roles[i % roles.length], st = wsStatus[(i * 3 + 1) % wsStatus.length];
    reqs.push({
      id: 1000 + i, assignmentId: 'WB-' + (2400 + i), requisitionNo: 'REQ-2026-' + String(101 + i).padStart(4, '0'),
      role: r[0] + ' - ' + r[1], job: 'JB-' + (300 + (i % 9)) + ' - ' + r[1], jobs: 1 + (i % 4), department: depts[i % depts.length],
      status: st, aging: 4 + ((i * 7) % 46), recruiterType: recTypes[i % 4], lead: 3 + (i % 9), tat: 18 + ((i * 5) % 25),
      posted: i % 3 !== 0 ? 'Yes' : 'No', recruiter: ['Rahul Mehta', 'Sneha Iyer', 'Vikram Rao', 'Neha Joshi'][i % 4], location: ['Pune', 'Mumbai', 'Bengaluru', 'Chennai'][i % 4],
      target: 2 + (i % 5), actual: i % 4, raisedBy: ['Meera Nair', 'Arjun Shah', 'Priya Das'][i % 3], raisedOn: '2026-' + String(1 + (i % 11)).padStart(2, '0') + '-' + String(3 + (i % 24)).padStart(2, '0'),
      approval: ['Approved', 'Pending', 'Approved', 'Rejected', 'Draft'][i % 5], experience: (2 + i % 8) + '-' + (5 + i % 8) + ' yrs', budget: 6 + (i % 10) * 2
    });
  }
  var stages = ['Sourcing', 'Screening', 'Interview', 'Pre-Offer', 'Offer', 'Onboarding'];
  var cands = [], names = ['Aarav Patel', 'Diya Sharma', 'Kabir Singh', 'Ira Menon', 'Rohan Gupta', 'Ananya Reddy', 'Vihaan Kapoor', 'Saanvi Bose', 'Arnav Desai', 'Meera Pillai', 'Dev Malhotra', 'Tara Chopra', 'Yash Kulkarni', 'Nisha Verma', 'Kunal Jain'];
  names.forEach(function (n, i) { cands.push({ id: 5000 + i, name: n, requisitionNo: reqs[i % reqs.length].requisitionNo, role: reqs[i % roles.length].role, stage: stages[i % stages.length], source: ['Portal', 'Referral', 'Vendor', 'Internal'][i % 4], experience: (1 + i % 9) + ' yrs', ctc: (6 + i % 12) + ' LPA', status: ['Active', 'Shortlisted', 'Rejected', 'Active', 'Hired'][i % 5], appliedOn: '2026-' + String(1 + i % 11).padStart(2, '0') + '-' + String(2 + i % 25).padStart(2, '0') }); });

  var leaveTypes = [{ id: 'CL', name: 'Casual Leave', total: 12, used: 5 }, { id: 'SL', name: 'Sick Leave', total: 10, used: 2 }, { id: 'PL', name: 'Privilege Leave', total: 18, used: 6 }, { id: 'CO', name: 'Comp Off', total: 4, used: 1 }];
  var leaves = [
    { id: 1, ref: 'LV-2026-0412', type: 'Casual Leave', from: '12/01/2026', to: '13/01/2026', days: 2, reason: 'Family function', status: 'Approved', approver: 'Meera Nair' },
    { id: 2, ref: 'LV-2026-0431', type: 'Sick Leave', from: '03/02/2026', to: '03/02/2026', days: 1, reason: 'Fever', status: 'Approved', approver: 'Meera Nair' },
    { id: 3, ref: 'LV-2026-0488', type: 'Privilege Leave', from: '16/03/2026', to: '20/03/2026', days: 5, reason: 'Vacation', status: 'Approved', approver: 'Meera Nair' },
    { id: 4, ref: 'LV-2026-0519', type: 'Casual Leave', from: '07/05/2026', to: '07/05/2026', days: 1, reason: 'Personal work', status: 'Rejected', approver: 'Arjun Shah' },
    { id: 5, ref: 'LV-2026-0602', type: 'Privilege Leave', from: '22/06/2026', to: '26/06/2026', days: 5, reason: 'Travel', status: 'Approved', approver: 'Meera Nair' },
    { id: 6, ref: 'LV-2026-0655', type: 'Comp Off', from: '14/08/2026', to: '14/08/2026', days: 1, reason: 'Worked on holiday', status: 'Approved', approver: 'Arjun Shah' },
    { id: 7, ref: 'LV-2026-0733', type: 'Casual Leave', from: '28/10/2026', to: '29/10/2026', days: 2, reason: 'Festival', status: 'Pending', approver: 'Meera Nair' },
    { id: 8, ref: 'LV-2026-0790', type: 'Sick Leave', from: '23/12/2026', to: '24/12/2026', days: 2, reason: 'Medical appointment', status: 'Pending', approver: 'Meera Nair' }
  ];
  window.MOCK = {
    departments: depts, roles: roles, stages: stages, requisitions: reqs, candidates: cands, leaveTypes: leaveTypes, leaves: leaves,
    holidays: ['2026-01-01', '2026-01-26', '2026-03-04', '2026-04-03', '2026-05-01', '2026-08-15', '2026-10-02', '2026-10-20', '2026-11-08', '2026-12-25'],
    holidayList: [['2026-01-26', 'Republic Day'], ['2026-03-04', 'Holi'], ['2026-05-01', 'Maharashtra Day'], ['2026-08-15', 'Independence Day'], ['2026-10-02', 'Gandhi Jayanti'], ['2026-12-25', 'Christmas']],
    employee: { code: 'EMP-10482', name: 'Anita Kulkarni', designation: 'HR Manager', department: 'Human Resources', location: 'Pune HQ', manager: 'Rajesh Menon', doj: '14/06/2019', email: 'anita.kulkarni@novanta.example', phone: '+91 98200 00000', dob: '08/11/1990', gender: 'Female', marital: 'Married', blood: 'B+', grade: 'M3', type: 'Permanent', shift: 'General (09:30 - 18:30)', pan: 'ABCDE1234F', uan: '1012 3456 7890', bank: 'HDFC Bank', acct: 'XXXXXX4821' },
    trend: { labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], opened: [12, 15, 9, 18, 14, 20, 17, 13, 16, 19, 11, 8], closed: [8, 11, 10, 12, 13, 15, 14, 12, 13, 16, 10, 7] }
  };
})();
