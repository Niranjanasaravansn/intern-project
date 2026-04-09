import React, { useState, useRef, CSSProperties, useEffect, ChangeEvent, MouseEvent, Fragment } from 'react';
import { useLocation } from 'react-router-dom';
import { Info, Plus, X, Upload, Eye, Trash2, Download, ChevronLeft } from 'lucide-react';
import { useReactToPrint } from 'react-to-print';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import 'bootstrap/dist/css/bootstrap.min.css';
import './expenditureapproval.css';
import KSRCTLogo from '../../shared/assets/images/ksrct_logo.png';

import authenticityUtility from '../../shared/utils/authenticityUtility';
import CustomTagInput from '../../shared/components/ui/CustomTagInput';
import CustomInput from '../../shared/components/ui/CustomInput';
import CustomDropdown, { OptionType } from '../../shared/components/ui/CustomDropdown';
import CustomToggle from '../../shared/components/ui/CustomToggle';
import AlertModal, { AlertType } from '../../shared/components/ui/AlertModal';

interface SelectOption {
  value: string;
  label: string;
}
interface BudgetRow {
  category: string;
  head: string;
  amount: string;
}
interface IncomeRow {
  id: string;
  incomeSource: string;
  contribution: string;
  amount: string;
  status: string;
  creditAccount: string;
}
interface PayeeRow {
  id: string;
  payeeName: string;
  bankName: string;
  accountNo: string;
  ifsc: string;
  branchName: string;
  url: string;
  amount: string;
  mode: string;
  accountName?: string;
  panNumber?: string;
  accountType?: string;
  beneficiaryType?: 'individual' | 'organization';
  organizationType?: string;
  msme?: string;
  gstin?: string;
  tdsDetails?: string;
}
interface BudgetHeadGroup {
  label: string;
  options: string[];
}
 
const SUBCATEGORY_OPTIONS: Record<string, string[]> = {
  Faculty_Team: [
    "Project Team",
    "Event Organizing Team",
    "Research Team",
    "Question Paper Setting Team",
  ],
  Student_Team: ["Computer Science and Engineering",
    "Electronics and Communication Engineering",
    "Mechanical Engineering",
    "Civil Engineering",
    "Information Technology",
  ],
  Department: [
    "Computer Science and Engineering",
    "Electronics and Communication Engineering",
    "Mechanical Engineering",
    "Civil Engineering",
    "Information Technology",
  ],
  Centre: [
    "Centre for Research",
    "Centre for Innovation",
    "Centre for Industry Collaboration",
  ],
  Cell: [
    "Placement Cell",
    "Entrepreneurship Development Cell",
    "Women Empowerment Cell",
    "Alumni Cell",
  ],
  Club: [
    "Coding Club",
    "Robotics Club",
    "Cultural Club",
    "Sports Club",
  ],
};

const BUDGET_HEAD_GROUPS: BudgetHeadGroup[] = [
  {
    label: 'Non-Recurring',
    options: [
      'Civil Infrastructure',
      'Electrical Infrastructure',
      'IT Infrastructure',
      'Furniture & Fixtures',
      'Vehicles',
      'Equipment',
      'Accessories & Kits',
    ],
  },
  {
    label: 'Recurring',
    options: [],
  },
  {
    label: 'Maintenance & Spares',
    options: [
      'Maintenance Charges',
      'Spares',
      'Annual Maintenance Charges',
    ],
  },
  {
    label: 'Operational',
    options: [
      'Consumables',
      'Software',
      'Membership & Subscriptions',
      'Student Essentials',
      'Printing & Stationery',
      'Postal Expenses',
      'Local Conveyance',
    ],
  },
  {
    label: 'Events & Engagement',
    options: [
      'Events & Competitions',
      'Meetings & Audits',
    ],
  },
  {
    label: 'Academics',
    options: [
      'Faculty Empowerment',
      'Staff Empowerment',
      'Sudent Empowerment',
      'Student Capacity Building',
      'Learning Resources',
      'Accreditation Expenses',
      'Professional Body Expenses',
    ],
  },
  {
    label: 'Branding & Outreach',
    options: [
      'Advertisement & Branding',
      'Public Relations',
      'Admissions',
    ],
  },
  {
    label: 'General',
    options: [
      'Research & Development',
      'Administrative Expenses',
      'Salary',
      'Bills & Payments',
      'Miscellaneous Expenses',
    ],
  },
];
const INCOME_SOURCE_OPTIONS = [
  'Government Funding',
  'Registration Fees',
  'Sponsorship',
  'Management',
  'Staff Club',
];
const toOptions = (items: string[]): OptionType[] =>
  items.map((item) => ({ value: item, label: item }));
const CONTRIBUTION_OPTIONS = ['Full', 'Partial'];
const STATUS_OPTIONS = ['Credited', 'Reimbursement'];
const CREDIT_ACCOUNT_OPTIONS = [
  'PRINCIPAL GNERAL A/C | 0751301000015840',
  'KSRCT-PRINCIPAL COMMON A/C | 0751301000264891',
  'PRINCIPAL SCHOLARSHIP A/C | 0751301000001328',
  'PRINCIPAL KSRCT ASSOCIATION ACCOUNT | 0751301000028594',
  'STAFF CLUB A/C | 0751301000005664',
  'SOCIETY OF AUTOMOTIVE ENGINEERS (SAE) CLUB KSRCTA/C | 0751301000021422',
  'KSRCT IETE CHAPTER A/C | 0751301000265626',
  'KSRCT CIVIL SERB NPDF | 0751301000264860',
  'KSRCT CIVIL SERB NPDF 2 | 0751301000265593',
  'K S RANGASAMY COLLEGE OF TECHNOLOGY AUTONOMOUS | 0751302000000224',
  'KSRCT-CNST A/C | 0751301000045784',
  'CSI CHAPTER BRANCH OF KSRCT A/C | 0751301000185368',
  'KSRCT NSS CORPUS FUND | 0751301000047863',
  'PRINCIPAL NSS UNIT KSRCT | 0751301000004545',
  'IEEE Student KSRCT | 0751301000059822',
  'ISTE Student Chapter KSRCT | 0751301000023696',
  'KSRCT RPS AICTE Project | 0075133800000643',
];
const CATEGORY_TYPE_OPTIONS = [
  'Individual Faculty',
  'Faculty_Team',
  'Student_Team',
  'Department',
  'Centre',
  'Cell',
  'Club',
  'Institution',
];
const PAYMENT_MODE_OPTIONS = ['NEFT', 'RTGS', 'IMPS', 'Cheque', 'Cash', 'G-Pay', 'PhonePe', 'Internal Transfer'];
const PAYMENT_STATUS_OPTIONS = ['Paid', 'Pending', 'Processing', 'Cancelled'];
const EVENT_SUBHEAD_GROUPS: Record<string, Array<{ label: string; options: OptionType[] }>> = {
  'Events & Competitions': [
    {
      label: 'Academic & Professional Development',
      options: toOptions([
        'Seminar',
        'Webinar',
        'Guest Lecture',
        'Workshop',
        'Hands-on Training',
        'FDP (Faculty Development Programme)',
        'STTP (Short-Term Training Programme)',
      ]),
    },
    {
      label: 'Conferences & Conclaves',
      options: toOptions([
        'National Conference',
        'International Conference',
        'Conclave',
        'Convention',
      ]),
    },
    {
      label: 'Industry & Networking',
      options: toOptions([
        'Industry Visit',
        'Expert Visit',
        'Networking Event',
        'Industry Interaction',
        'MoU Signing',
      ]),
    },
    {
      label: 'Association & Institutional Activities',
      options: toOptions([
        'Association Function',
        'Alumni Meeting',
        'Alumni Interaction',
        'Parents Meeting',
      ]),
    },
    {
      label: 'Outreach Event',
      options: toOptions([
        'School Visit',
        'Awareness Program',
        'Campaigns',
        'Mini Marathon',
      ]),
    },
    {
      label: 'Competitions & Innovation',
      options: toOptions([
        'Hackathons',
        'Competitions',
        'Club Activities',
        'Project Expo',
        'Ideathon',
        'Start-up meet',
        'Mentoring Sessions',
      ]),
    },
    {
      label: 'Cultural & Celebrations',
      options: toOptions([
        'Annual Day',
        'Sports Day',
        'Graduation Day',
        'Science Day',
        'Womens Day',
        'Celebration Day',
        'Festival Celebrations',
        'Dakshaa',
        'Harmonicks',
      ]),
    },
    {
      label: 'Sports & Student Engagement',
      options: toOptions([
        'Sports Meet',
        'Sports Day (Engagement)',
        'Camp',
        'Rally',
        'Student Induction Programme',
        'Orientation Session',
      ]),
    },
  ],
  'Meetings & Audits': [
    {
      label: 'Institutional Governance',
      options: toOptions([
        'Governing Body Meeting',
        'Research Advisory Board Meeting',
        'Finance Committee Meeting',
        'Result Passing Board Meeting',
        'Examination Committee Meeting',
        'Placement Meeting',
        'Network Meeting',
      ]),
    },
    {
      label: 'Academic Governance',
      options: toOptions([
        'Academic Council Meeting',
        'Standing Committee Meeting',
        'Board of Studies Meeting',
        'DAB Meeting',
      ]),
    },
    {
      label: 'Audits',
      options: toOptions([
        'Academic Audit',
        'Administrative Audit',
        'Energy & Green Audit',
        'Government Meetings',
      ]),
    },
  ],
};

const flattenOptions = (options: Array<OptionType | { label: string; options: OptionType[] }>): OptionType[] =>
  options.flatMap((opt) => ('options' in opt ? opt.options : opt));

const getSelectedOption = (
  value: string | number,
  options: Array<OptionType | { label: string; options: OptionType[] }>
): OptionType | null =>
  flattenOptions(options).find((opt) => String(opt.value) === String(value)) ?? null;

const PRIMARY_HEAD_OPTIONS: Array<{ label: string; options: OptionType[] }> =
  BUDGET_HEAD_GROUPS.map((group) => ({
    label: group.label,
    options: toOptions(group.options),
  }));
const SUB_HEAD_BY_BUDGET_HEAD: Record<string, string[]> = {

  'Civil Infrastructure': [
    'Construction Works',
    'Partition Works',
    'False Ceiling Works',
    'Plumbing Works',
    'Canopy',
  ],

  'Electrical Infrastructure': [
    'Electrical Wiring',
    'Lights & Fans',
    'Lift Installation',
    'Air Conditioner',
    'UPS Inverter',
    'Battery',
  ],

  'IT Infrastructure': [
    'Hardwares',
    'Softwares',
    'Hard Disks',
    'Monitors',
    'Wi-fi Router',
    'Network Materials',
    'Laptops',
    'Interactive Displays',
    'Desktops',
    'CCTV Materials',
    'Television',
    'Projectors',
    'Printers',
    'Mobiles & Tablet',
    'Mic & Speakers',
    'Amplifiers',
    'A/V Equipment',
    'Intercom',
    'Xerox Machine',
  ],

  'Furniture & Fixtures': [
    'Chair',
    'Faculty Table',
    'Computer Table',
    'Discussion Table',
    'Work Table',
    'Wooden Cup Boards',
  ],

  Vehicles: [
    'Two Wheeler',
    'Light Motor Vehicle',
    'Heavy Motor Vehicle',
  ],

  Equipment: [
    'Lab Equipment',
    'Consultancy Equipment',
    'Research Equipment',
    'Equipment Upgrade',
  ],

  'Accessories & Kits': [
    'Power Tools',
    'Weighing Machine',
    'Drilling Machine',
    'Drone Kit',
  ],

  'Maintenance Charges': [
    'Building Maintenance',
    'Computer Maintenance',
    'Electrical Maintenance',
    'Furniture Maintenance',
    'Plumbing Maintenance',
    'Vehicle Maintenance',
    'Garden Maintenance',
    'Equipment Maintenance',
    'Infrastructure Maintenance',
    'AC Maintenance',
    'UPS Maintenance',
    'Lift Maintenance',
    'Printer Maintenance',
    'Painting',
  ],

  Spares: ['Printer Donors', 'SMPS', 'Chargers'],

  'Annual Maintenance Charges': [
    'Equipment Maintenance',
    'Software Maintenance',
  ],


  Consumables: [
    'Chemicals',
    'Glasswares',
    'Plasticwares',
    'Electrical Components',
    'Electronic Components',
    'Mechanical Components',
    'Construction Materials',
    'Cutting Tools',
    'Oils & Lubricants',
    'Metals & Alloys',
    'Carpentary Items',
    'Others',
  ],

  Software: [
    'Plagiarism',
    'Grammer Check',
    'Grievance',
    'Programming',
    'Modelling',
    'Analysis',
    'Antivirus',
    'Firewall',
    'Graphical Design',
    'AI Tools',
    'Others',
  ],

  'Membership & Subscriptions': [
    'Professional Body fees',
    'Membership fees',
    'Annual Membership fee',
    'Journals',
    'Magazines',
    'Newspaper',
    'DELNET',
    'E-Resources',
    'Data Subscription Charges',
  ],

  'Student Essentials': ['Note Books', 'Log Books', 'ID Card', 'Others'],

  'Printing & Stationery': [
    'Banner',
    'Pamphlet',
    'Brochure',
    'Vinyl Boards',
    'Certificates',
    'Diary',
    'Calendar',
    'Visitng Card',
    'Seal/ Stamp Pad',
    'Pen/ Pencil/ Eraser',
    'Stapler/ Punching Machine',
    'Files/ Folders',
    'Entry Registers',
    'Print Sheets',
    'Others',
  ],

  'Postal Expenses': [
    'Frieght Charges',
    'Postal Charges',
    'Courier Charges',
    'Others',
  ],

  'Local Conveyance': [
    'Travel Expense',
    'Food & Refreshment',
    'Beta',
    'Others',
  ],

  'Events & Competitions': [
    'Remuneration',
    'Travel',
    'Accommodation',
    'Memento & Gifts',
    'Food & Refreshment',
    'A/V Arrangements',
    'Stationary',
    'Printing',
    'Prizes',
    'Publication Charges',
    'Promotions',
    'Decorations',
    'Event Logistics',
    'Registration Kit',
    'Give away',
    'T-Shirt',
    'Bag',
    'Consumables',
    'Others',
],

  'Meetings & Audits': [
    'Remuneration',
    'Travel',
    'Accommodation',
    'Memento & Gifts',
    'Food & Refreshment',
    'Stationary',
    'Printing',
    'Others',
  ],

  'Faculty Empowerment': [
    'Registration fee',
    'Travel Allowance',
    'Food & Refreshment',
    'Accommodation',
    'Daily Allowance',
    'Membership Fees',
    'Incentives',
    'Leadership Meet',
    'Faculty Welfare',
  ],

  'Staff Empowerment': [
    'Registration fee',
    'Travel Allowance',
    'Food & Refreshment',
    'Accommodation',
    'Daily Allowance',
    'Incentives',
    'Staff Welfare',
  ],

  'Sudent Empowerment': [
    'Registration fee',
    'Travel Support',
    'Food & Refreshment',
    'Accommodation',
    'Certification Costs',
    'Medical Expense',
    'Incentives',
    'Prizes',
    'Student Welfare',
    'Student Uniform',
  ],

  'Student Capacity Building': [
    'Skill Development Training',
    'ApptitudeTraining',
    'Higher Education Coaching',
    'Competitive Exam Coaching',
    'Placement Training',
    'Placement Drives',
    'One Credit Course',
    'Value Added Course',
    'Certification Programs',
    'Internship',
    'International Connect',
    'Exposure Visit',
    'Language Proficiency Courses',
    'Others',
  ],

  'Learning Resources': ['Text Books', 'E-Resources'],

  'Accreditation Expenses': [
    'NAAC Fees',
    'NBA Fees',
    'NAAC Inspection',
    'NBA Inspection',
  ],

  'Advertisement & Branding': [
    'News Paper Advertisement',
    'Digital Promotion',
  ],

  'Public Relations': ['Press & Media', 'Promotions', 'Branding', 'Corporate Gift'],

  Admissions: [
    'Stalls',
    'School Visits',
    'Field Visits',
    'Student Directory',
    'Consultant Charges',
  ],


  'Research & Development': [
    'Seed Fund (Product Development)',
    'Seed Fund (IPR Charges)',
    'Seed Fund (Travel)',
    'Institute Research Fellowship',
    'Research Grant',
    'Publication Support',
    'Consultancy',
    'Research Cenre Renewal',
    'HI Contribution',
  ],

  'Administrative Expenses': [
    'AICTE Fees',
    'Affiliation Fees',
    'Anna University Fees',
    'DOTE Fees',
    'Consortium Fees',
    'Inspection Expenses',
    'Autonomous Charges',
    'DTCP Approval',
    'Licenses & Taxes',
    'Spirit License',
    'License Renewal',
    'Insurance Charges',
    'Water Charges',
    'Stamp Charges',
    'Flag Day Expenses',
    'Fee Fixation Expenses',
    'Scholarship Expenses',
    'International Travel',
    'Testing Charges',
  ],

  Salary: [
    'Monthly Salary',
    'Provident Fund',
    'Emoluments',
    'Professional Payments',
    'Wages',
  ],

  'Bills & Payments': [
    'Electricity Charges',
    'Internet Charges',
    'Telephone Charges',
  ],

  'Miscellaneous Expenses': [
    'Bank Charges',
    'Bank Interest',
    'Loan Processing Charges',
    'Generator & Fuel',
    'Guest House',
    'Fire Extinguisher',
    'General Expenses',
    'Sewage Treatment',
    'Farm Expenses',
    'Laundry Service',
    'House Keeping',
    'RO Mineral Water',
    'Audit Fees',
    'Office Expenses',
    'Pooja Expenses',
    'Fire Extinguisher',
    'First Aid Kit Expenses',
  ],
};

const BUDGET_SELECT_STYLES = {
  control: (base: any, state: any) => ({
    ...base,
    minHeight: '45px',
    height: 45,
    borderRadius: '12px',
    border: state.isFocused
      ? '1px solid #0069ab'
      : '1px solid #e0e0e0',
    backgroundColor: '#fcfdff',
    boxShadow: state.isFocused
      ? '0 0 0 3px rgba(0, 105, 171, 0.15)'
      : 'none',
    '&:hover': {
      borderColor: '#0069ab'
    }
  }),
  dropdownIndicator: (base: any, state: any) => ({
    ...base,
    padding: '0 12px',
    color: '#666',
    transition: 'transform 0.2s ease',
    transform: state.selectProps.menuIsOpen ? 'rotate(180deg)' : 'rotate(0deg)'
  }),
  indicatorSeparator: () => ({ display: 'none' }),
  valueContainer: (base: any) => ({
    ...base,
    padding: '2px 8px',
    justifyContent: 'center',  // This centers the text horizontally
    alignItems: 'center',
    display: 'flex'
  }),
  singleValue: (base: any) => ({
    ...base,
    color: '#333',
    fontSize: '0.95rem',
    textAlign: 'center',  // Center text
    margin: 0,
    position: 'static',
    transform: 'none',
    maxWidth: 'calc(100% - 20px)'
  }),
  input: (base: any) => ({
    ...base,
    color: '#333',
    padding: '0',
    margin: '0',
    textAlign: 'center',
    '& input': {
      textAlign: 'center !important'
    }
  }),
  placeholder: (base: any) => ({
    ...base,
    textAlign: 'center',
    color: '#999',
    margin: 0,
    position: 'static',
    transform: 'none'
  }),
  menu: (base: any) => ({
    ...base,
    zIndex: 999999,
    backgroundColor: 'white',
    borderRadius: '12px',
    boxShadow: '0 8px 25px rgba(0,0,0,0.15)',
    marginTop: '4px',
    overflow: 'hidden'
  }),
  menuList: (base: any) => ({
    ...base,
    padding: '8px 0',
    maxHeight: '300px'
  }),
  option: (base: any, state: any) => ({
    ...base,
    padding: '10px 15px',
    backgroundColor: state.isSelected
      ? '#0069ab'
      : state.isFocused
        ? 'rgba(0,105,171,0.1)'
        : 'white',
    color: state.isSelected ? 'white' : '#333',
    cursor: 'pointer',
    textAlign: 'center',  // Center option text
    fontSize: '0.9rem',
    '&:active': {
      backgroundColor: '#0069ab',
      color: 'white'
    }
  })
};

const createIncomeRow = (): IncomeRow => ({
  id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  incomeSource: '',
  contribution: '',
  amount: '',
  status: '',
  creditAccount: '',
});

const createPayeeRow = (): PayeeRow => ({
  id: typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
  payeeName: '',
  bankName: '',
  accountNo: '',
  ifsc: '',
  branchName: '',
  url: '',
  amount: '',
  mode: '',
  accountName: '',
  panNumber: '',
  accountType: '',
  beneficiaryType: 'individual',
  organizationType: '',
  msme: '',
  gstin: '',
  tdsDetails: '',
});

// ==================== ADD PAYEE MODAL COMPONENT ====================
// ==================== ADD PAYEE MODAL COMPONENT (FIXED) ====================
interface AddPayeeModalProps {
  show: boolean;
  onClose: () => void;
  onAddPayee: (payee: PayeeRow) => void;
  showAlert: (message: React.ReactNode, type: AlertType, title?: string, showCancel?: boolean, confirmText?: string, onConfirm?: () => void) => void;
}

const AddPayeeModal: React.FC<AddPayeeModalProps> = ({ show, onClose, onAddPayee, showAlert }) => {
  // Separate data for Individual and Organization
  const [individualData, setIndividualData] = useState<{
    payeeName: string;
    accountName: string;
    panNumber: string;
    accountNo: string;
    accountType: string;
    bankName: string;
    branchName: string;
    ifsc: string;
  }>({
    payeeName: '',
    accountName: '',
    panNumber: '',
    accountNo: '',
    accountType: '',
    bankName: '',
    branchName: '',
    ifsc: '',
  });

  const [organizationData, setOrganizationData] = useState<{
    payeeName: string;
    accountName: string;
    organizationType: string;
    msme: string;
    gstin: string;
    panNumber: string;
    tdsDetails: string;
    tdsSection: string;
    accountNo: string;
    accountType: string;
    bankName: string;
    branchName: string;
    ifsc: string;
  }>({
    payeeName: '',
    accountName: '',
    organizationType: '',
    msme: '',
    gstin: '',
    panNumber: '',
    tdsDetails: '',
    tdsSection: '',
    accountNo: '',
    accountType: '',
    bankName: '',
    branchName: '',
    ifsc: '',
  });

  const [beneficiaryType, setBeneficiaryType] = useState<'individual' | 'organization'>('individual');

  // Helper: Save current form data based on active type
  const saveCurrentData = () => {
    if (beneficiaryType === 'individual') {
      setIndividualData({
        payeeName: newPayeeName,
        accountName: newAccountName,
        panNumber: newPanNumber,
        accountNo: newAccountNo,
        accountType: newAccountType,
        bankName: newBankName,
        branchName: newBranchName,
        ifsc: newIfsc,
      });
    } else {
      setOrganizationData({
        payeeName: newPayeeName,
        accountName: newAccountName,
        organizationType: orgType,
        msme: msmeValue,
        gstin: gstinValue,
        panNumber: orgPanNumber,
        tdsDetails: tdsValue,
        tdsSection: tdsSectionValue,
        accountNo: newAccountNo,
        accountType: newAccountType,
        bankName: newBankName,
        branchName: newBranchName,
        ifsc: newIfsc,
      });
    }
  };

  // Load data for the active type
  const loadDataForType = (type: 'individual' | 'organization') => {
    if (type === 'individual') {
      const data = individualData;
      setNewPayeeName(data.payeeName);
      setNewAccountName(data.accountName);
      setNewPanNumber(data.panNumber);
      setNewAccountNo(data.accountNo);
      setNewAccountType(data.accountType);
      setNewBankName(data.bankName);
      setNewBranchName(data.branchName);
      setNewIfsc(data.ifsc);
      setOrgType('');
      setMsmeValue('');
      setGstinValue('');
      setOrgPanNumber('');
      setTdsValue('');
      setTdsSectionValue('');
    } else {
      const data = organizationData;
      setNewPayeeName(data.payeeName);
      setNewAccountName(data.accountName);
      setNewAccountNo(data.accountNo);
      setNewAccountType(data.accountType);
      setNewBankName(data.bankName);
      setNewBranchName(data.branchName);
      setNewIfsc(data.ifsc);
      setOrgType(data.organizationType);
      setMsmeValue(data.msme);
      setGstinValue(data.gstin);
      setOrgPanNumber(data.panNumber);
      setTdsValue(data.tdsDetails);
      setTdsSectionValue(data.tdsSection);
    }
  };

  // Reset everything to empty (for fresh start)
  const resetToEmpty = () => {
    setNewPayeeName('');
    setNewAccountName('');
    setNewPanNumber('');
    setNewAccountNo('');
    setNewAccountType('');
    setNewBankName('');
    setNewBranchName('');
    setNewIfsc('');
    setOrgType('');
    setMsmeValue('');
    setGstinValue('');
    setOrgPanNumber('');
    setTdsValue('');
    setTdsSectionValue('');
  };

  // When modal opens, load Individual data (preserved) and set type to Individual
  useEffect(() => {
    if (show) {
      setBeneficiaryType('individual');
      loadDataForType('individual');
    }
  }, [show]);

  // ESC key handler - ADD THIS useEffect
  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && show) {
        onClose();
      }
    };

    if (show) {
      document.addEventListener('keydown', handleEscKey);
      // Prevent body scrolling when modal is open
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscKey);
      document.body.style.overflow = 'unset';
    };
  }, [show, onClose]);

  // Handle toggle
  const handleToggle = (type: 'individual' | 'organization') => {
    if (type === beneficiaryType) return;
    saveCurrentData();
    setBeneficiaryType(type);
    if (type === 'individual') {
      loadDataForType('individual');
    } else {
      resetToEmpty();
    }
  };

  // Individual fields state
  const [newPayeeName, setNewPayeeName] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [newPanNumber, setNewPanNumber] = useState('');
  const [newAccountNo, setNewAccountNo] = useState('');
  const [newAccountType, setNewAccountType] = useState('');
  const [newBankName, setNewBankName] = useState('');
  const [newBranchName, setNewBranchName] = useState('');
  const [newIfsc, setNewIfsc] = useState('');

  // Organization fields state
  const [orgType, setOrgType] = useState('');
  const [msmeValue, setMsmeValue] = useState('');
  const [gstinValue, setGstinValue] = useState('');
  const [orgPanNumber, setOrgPanNumber] = useState('');
  const [tdsValue, setTdsValue] = useState('');
  const [tdsSectionValue, setTdsSectionValue] = useState('');

  const ORGANIZATION_TYPE_OPTIONS = [
    'Sole Proprietorship',
    'Partnership Firm',
    'Private Company',
    'Public Limited',
    'Trust / Society',
    'Government Entity'
  ];

  const TDS_SECTION_OPTIONS = [
    '192 – Salary',
    '194C – Contractor / Work',
    '194J – Professional / Technical Services',
    '194H – Commission / Brokerage',
    '194I – Rent',
    '194Q – Purchase of Goods',
    '195 – Non-Resident Payments',
    'Others'
  ];

  const handleModalSubmit = async () => {
    if (!newPayeeName) {
      showAlert('Please enter Beneficiary Name', 'warning');
      return;
    }
    if (!newAccountNo || !newBankName || !newBranchName || !newIfsc) {
      showAlert('Please fill all required payee fields before saving.', 'warning');
      return;
    }

    const payload = {
      payee_name: newPayeeName,
      account_name: newAccountName,
      pan_number: newPanNumber,
      account_no: newAccountNo,
      account_type: newAccountType,
      bank_name: newBankName,
      branch_name: newBranchName,
      ifsc: newIfsc,
      beneficiary_type: beneficiaryType,
      ...(beneficiaryType === 'organization' && {
        organization_type: orgType,
        msme: msmeValue,
        gstin: gstinValue,
        tds_details: tdsValue === 'Yes' ? tdsSectionValue : 'No'
      }),
    };

    try {
      const response = await authenticityUtility.post('/expenditure/payees', payload) as { status: string; data: Record<string, unknown>; message?: string };
      if (response.status !== 'success' || !response.data) {
        showAlert(response.message || 'Unable to save payee.', 'error');
        return;
      }

      const savedPayee = response.data;
      const payeeToAdd: PayeeRow = {
        id: crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        payeeName: String(savedPayee.payee_name || newPayeeName),
        bankName: String(savedPayee.bank_name || newBankName),
        accountNo: String(savedPayee.account_no || newAccountNo),
        ifsc: String(savedPayee.ifsc || newIfsc),
        branchName: String(savedPayee.branch_name || newBranchName),
        url: '',
        amount: '',
        mode: '',
        accountName: String(savedPayee.account_name || newAccountName),
        accountType: String(savedPayee.account_type || newAccountType),
        beneficiaryType: String(savedPayee.beneficiary_type || beneficiaryType) as PayeeRow['beneficiaryType'],
        panNumber: String(savedPayee.pan_number || newPanNumber),
        organizationType: String(savedPayee.organization_type || ''),
        msme: String(savedPayee.msme || ''),
        gstin: String(savedPayee.gstin || ''),
        tdsDetails: String(savedPayee.tds_details || ''),
      };

      onAddPayee(payeeToAdd);
      onClose();
      showAlert('Payee saved successfully and added to the form.', 'success');
    } catch (error) {
      console.error('Error saving payee:', error);
      showAlert('Could not save payee. Please try again.', 'error');
    }
  };

  if (!show) return null;

  return (
    <div 
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.32)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1200,
        backdropFilter: 'blur(4px)',
        cursor: 'pointer'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div 
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '24px',
          width: '560px',
          maxWidth: '90%',
          maxHeight: '85vh',
          overflowY: 'auto',
          padding: '0',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          position: 'relative',
          fontFamily: '"Inter", "Segoe UI", sans-serif',
          cursor: 'default'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          onClick={onClose} 
          style={{ 
            position: 'absolute', 
            top: '16px', 
            right: '16px', 
            background: 'none', 
            border: 'none', 
            cursor: 'pointer', 
            color: '#6c757d', 
            padding: '0', 
            margin: '0', 
            fontSize: '20px', 
            zIndex: 10, 
            lineHeight: 1,
            transition: 'color 0.2s'
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = '#0069ab'}
          onMouseLeave={(e) => e.currentTarget.style.color = '#6c757d'}
        >
          <X size={18} />
        </button>

        <div style={{ padding: '28px 32px' }}>
          {/* Toggle Buttons */}
          <div style={{ display: 'flex', gap: '16px', marginBottom: '28px', backgroundColor: '#f5f7fa', borderRadius: '40px', padding: '6px', width: '100%' }}>
            <button 
              onClick={() => handleToggle('individual')} 
              style={{ 
                flex: 1, 
                padding: '10px 20px', 
                borderRadius: '32px', 
                border: 'none', 
                backgroundColor: beneficiaryType === 'individual' ? '#0069ab' : 'transparent', 
                color: beneficiaryType === 'individual' ? '#ffffff' : '#4a5568', 
                fontWeight: 600, 
                fontSize: '14px', 
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              Individual
            </button>
            <button 
              onClick={() => handleToggle('organization')} 
              style={{ 
                flex: 1, 
                padding: '10px 20px', 
                borderRadius: '32px', 
                border: 'none', 
                backgroundColor: beneficiaryType === 'organization' ? '#0069ab' : 'transparent', 
                color: beneficiaryType === 'organization' ? '#ffffff' : '#4a5568', 
                fontWeight: 600, 
                fontSize: '14px', 
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              Organization
            </button>
          </div>

          {/* Individual Fields */}
          {beneficiaryType === 'individual' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px', fontSize: '0.9rem', fontWeight: 600, color: '#2d3748' }}>Beneficiary</label>
                <div style={{ flex: 1, display: 'flex', gap: '24px' }}>
                  {['KSRCT', 'KSREI', 'External'].map(opt => (
                    <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                      <input type="radio" name="beneficiaryInd" value={opt} checked={newPayeeName === opt} onChange={() => setNewPayeeName(opt)} />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>Account Name</label>
                <input type="text" style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} value={newAccountName} onChange={(e) => setNewAccountName(e.target.value)} placeholder="Enter account name" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>PAN Number</label>
                <input type="text" style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} value={newPanNumber} onChange={(e) => setNewPanNumber(e.target.value)} placeholder="Enter PAN number" />
              </div>
            </div>
          )}

          {/* Organization Fields */}
          {beneficiaryType === 'organization' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>Beneficiary</label>
                <div style={{ flex: 1, display: 'flex', gap: '24px' }}>
                  {['KSRCT', 'KSREI', 'External'].map(opt => (
                    <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                      <input type="radio" name="beneficiaryOrg" value={opt} checked={newPayeeName === opt} onChange={() => setNewPayeeName(opt)} />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>Account Name</label>
                <input type="text" style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} value={newAccountName} onChange={(e) => setNewAccountName(e.target.value)} placeholder="Enter organization name" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '129px' }}>Organization Type</label>
                <select style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} value={orgType} onChange={(e) => setOrgType(e.target.value)}>
                  <option value="">Select</option>
                  {ORGANIZATION_TYPE_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>MSME</label>
                <div style={{ flex: 1, display: 'flex', gap: '24px' }}>
                  <label><input type="radio" name="msme" value="Yes" onChange={(e) => setMsmeValue(e.target.value)} /> Yes</label>
                  <label><input type="radio" name="msme" value="No" onChange={(e) => setMsmeValue(e.target.value)} /> No</label>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>GSTIN</label>
                <input type="text" style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} value={gstinValue} onChange={(e) => setGstinValue(e.target.value)} placeholder="Enter GSTIN" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>PAN Number</label>
                <input type="text" style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} value={orgPanNumber} onChange={(e) => setOrgPanNumber(e.target.value)} placeholder="Enter PAN number" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>TDS Details</label>
                <div style={{ flex: 1, display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input type="radio" name="tds" value="Yes" onChange={(e) => setTdsValue(e.target.value)} /> Yes
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input type="radio" name="tds" value="No" onChange={(e) => setTdsValue(e.target.value)} /> No
                  </label>
                  {tdsValue === 'Yes' && (
                    <select 
                      style={{ 
                        width: '120px',
                        flex: 1,
                        minWidth: '200px',
                        height: '48px', 
                        padding: '0 16px', 
                        borderRadius: '16px', 
                        border: '1px solid #e2e8f0', 
                        backgroundColor: '#f8fafc',
                        fontSize: '0.95rem',
                        outline: 'none',
                        cursor: 'pointer'
                      }} 
                      value={tdsSectionValue} 
                      onChange={(e) => setTdsSectionValue(e.target.value)}
                    >
                      <option value="">Select TDS Section</option>
                      {TDS_SECTION_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Common Bank Details (appear for both) */}
          <div style={{ marginTop: beneficiaryType === 'individual' ? '28px' : '20px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>Account Number</label>
                <input type="text" style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} value={newAccountNo} onChange={(e) => setNewAccountNo(e.target.value)} placeholder="Enter account number" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>Account Type</label>
                <div style={{ flex: 1, display: 'flex', gap: '24px' }}>
                  <label><input type="radio" name="accountType" value="Savings" checked={newAccountType === 'Savings'} onChange={() => setNewAccountType('Savings')} /> Savings</label>
                  <label><input type="radio" name="accountType" value="Current" checked={newAccountType === 'Current'} onChange={() => setNewAccountType('Current')} /> Current</label>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>Bank Name</label>
                <input type="text" style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} value={newBankName} onChange={(e) => setNewBankName(e.target.value)} placeholder="Enter bank name" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>Branch Name</label>
                <input type="text" style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} value={newBranchName} onChange={(e) => setNewBranchName(e.target.value)} placeholder="Enter branch name" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <label style={{ width: '130px' }}>IFSC Code</label>
                <input type="text" style={{ flex: 1, height: '48px', padding: '0 16px', borderRadius: '16px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc', textTransform: 'uppercase' }} value={newIfsc} onChange={(e) => setNewIfsc(e.target.value.toUpperCase())} placeholder="Enter IFSC code" />
              </div>
            </div>
          </div>

          <button 
            onClick={handleModalSubmit} 
            style={{ 
              width: '100%', 
              height: '52px', 
              backgroundColor: '#0069ab', 
              color: '#ffffff', 
              border: 'none', 
              borderRadius: '16px', 
              fontSize: '1rem', 
              fontWeight: 600, 
              marginTop: '32px', 
              cursor: 'pointer',
              transition: 'background-color 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#005492'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#0069ab'}
          >
            Submit
          </button>
        </div>
      </div>
    </div>
  );
};

const ExpenditureApproval: React.FC = () => {
  const location = useLocation();
  const [applicantName, setApplicantName] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [designation, setDesignation] = useState<string>('');
  const [mobile, setMobile] = useState<string>('');
  const [department, setDepartment] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [amountProposed, setAmountProposed] = useState<string>('');
  const [directorComments, setDirectorComments] = useState<string>('');
  const [directorStatus, setDirectorStatus] = useState<string>('');
  const [principalComments, setPrincipalComments] = useState<string>('');
  const [principalStatus, setPrincipalStatus] = useState<string>('');
  const [principalPriority, setPrincipalPriority] = useState<string>('');
  const [chairmanComments, setChairmanComments] = useState<string>('');
  const [chairmanStatus, setChairmanStatus] = useState<string>('');
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [isBudgetProposed, setIsBudgetProposed] = useState<string>('');
  const [balanceAmount, setBalanceAmount] = useState<string>('');
  const [debitStatus, setDebitStatus] = useState<'credited' | 'reimbursement' | ''>('');
  const [email, setEmail] = useState<string>('');
  const [budgetRows, setBudgetRows] = useState([
    { category: "", head: "", amount: "" },]);
  const [showIncomeSection, setShowIncomeSection] = useState<boolean>(false);
  const [incomeRows, setIncomeRows] = useState<IncomeRow[]>([createIncomeRow()]);
  const [payeeRows, setPayeeRows] = useState<PayeeRow[]>([createPayeeRow()]);
  const [showBulkNEFT, setShowBulkNEFT] = useState<boolean>(false);

  const lookupSavedPayee = async (rowId: string, accountNo: string, ifsc: string) => {
    const sanitizedAccountNo = String(accountNo || '').trim();
    const sanitizedIfsc = String(ifsc || '').trim();
    if (!sanitizedAccountNo || !sanitizedIfsc) return;

    try {
      const response = await authenticityUtility.get(
        `/expenditure/payees?search=${encodeURIComponent(`${sanitizedAccountNo} ${sanitizedIfsc}`)}`
      ) as { status: string; data: Array<Record<string, unknown>> };

      if (response.status !== 'success' || !Array.isArray(response.data)) return;

      const exactMatch = response.data.find((payee) =>
        String(payee.account_no || '').trim().toLowerCase() === sanitizedAccountNo.toLowerCase() &&
        String(payee.ifsc || '').trim().toUpperCase() === sanitizedIfsc.toUpperCase()
      );

      if (!exactMatch) return;

      setPayeeRows((rows) =>
        rows.map((row) =>
          row.id === rowId
            ? {
                ...row,
                payeeName: String(exactMatch.payee_name || row.payeeName),
                bankName: String(exactMatch.bank_name || row.bankName),
                branchName: String(exactMatch.branch_name || row.branchName),
                accountName: String(exactMatch.account_name || row.accountName),
                accountType: String(exactMatch.account_type || row.accountType),
                panNumber: String(exactMatch.pan_number || row.panNumber),
                beneficiaryType: String(exactMatch.beneficiary_type || row.beneficiaryType) as PayeeRow['beneficiaryType'],
                gstin: String(exactMatch.gstin || row.gstin),
                tdsDetails: String(exactMatch.tds_details || row.tdsDetails),
              }
            : row,
        ),
      );
    } catch (error) {
      console.error('Error looking up saved payee:', error);
    }
  };

  const handlePayeeRowBlur = async (rowId: string, accountNo: string, ifsc: string) => {
    if (!accountNo || !ifsc) return;
    await lookupSavedPayee(rowId, accountNo, ifsc);
  };

  const [paymentDetails, setPaymentDetails] = useState({
    mode: '',
    refNo: '',
    date: new Date().toISOString().split('T')[0],
    status: 'Pending',
    debitAccount: ''
  });
  const [uploadedPayeeBills, setUploadedPayeeBills] = useState<File[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [employeeId, setEmployeeId] = useState<number | null>(null);
  const [isExternalApplicant, setIsExternalApplicant] = useState<boolean>(false);
  const [applicantSearchQuery, setApplicantSearchQuery] = useState<string>('');
  const [applicantSearchResults, setApplicantSearchResults] = useState<Array<{ employee_id: number; name: string; designation: string; department: string; email: string; mobile: string; employee_type: string }>>([]);
  const [showApplicantDropdown, setShowApplicantDropdown] = useState<boolean>(false);
  const componentRef = useRef<HTMLDivElement>(null);
  const [isApplicantCardOpen, setIsApplicantCardOpen] = useState(true);

  const [advanceRows, setAdvanceRows] = useState<{ id: string; budgetHead: string | number; subHead: string | number; budget: string; preAdvance: string; advance: string; }[]>([{ id: Date.now().toString(), budgetHead: '', subHead: '', budget: '', preAdvance: '', advance: '' }]);
  const [settlementRows, setSettlementRows] = useState<{ id: string; budgetHead: string | number; subHead: string | number; budget: string; advance: string; settlement: string; }[]>([{ id: Date.now().toString() + 's', budgetHead: '', subHead: '', budget: '', advance: '', settlement: '' }]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [categoryType, setCategoryType] = useState<string>('');
  const [categoryItem, setCategoryItem] = useState<string>('');
  const [categorySelections, setCategorySelections] = useState<string[]>([]);
  const [primaryHead, setPrimaryHead] = useState<string>('');
  const [eventSubHead, setEventSubHead] = useState<string>('');
  const [showBudgetHeadModal, setShowBudgetHeadModal] = useState<boolean>(false);
  const [selectedBudgetHeadForModal, setSelectedBudgetHeadForModal] = useState<string>('');
  const [beneficiarySearchQuery, setBeneficiarySearchQuery] = useState<string>('');
  const [beneficiarySearchResults, setBeneficiarySearchResults] = useState<Array<{
    employeeid: number; name: string; designation: string; department: string;
  }>>([]);
  const [showBeneficiaryDropdown, setShowBeneficiaryDropdown] = useState(false);
  const [beneficiaryEmployeeId, setBeneficiaryEmployeeId] = useState<number | null>(null);
  const [isPayeeCardOpen, setIsPayeeCardOpen] = useState(true);
  const [showAddPayeeModal, setShowAddPayeeModal] = useState(false);
  const [newPayee, setNewPayee] = useState<PayeeRow>(createPayeeRow());

  const [expenditureSubRows, setExpenditureSubRows] = useState<{ id: string; budgetHead: string | number; subHead: string | number; budget: string; expenditure: string; autoSum: string; }[]>([{ id: Date.now().toString() + 'e', budgetHead: '', subHead: '', budget: '', expenditure: '', autoSum: '' }]);
  const [activeTab, setActiveTab] = useState<'Advance' | 'Settlement' | 'Expenditure' | null>(location.state?.activeTab || null);

  const addAdvanceRow = () => setAdvanceRows([...advanceRows, { id: Date.now().toString() + Math.random(), budgetHead: '', subHead: '', budget: '', preAdvance: '', advance: '' }]);
  const removeAdvanceRow = (id: string) => setAdvanceRows(advanceRows.filter(r => r.id !== id));

  const addSettlementRow = () => setSettlementRows([...settlementRows, { id: Date.now().toString() + Math.random(), budgetHead: '', subHead: '', budget: '', advance: '', settlement: '' }]);
  const removeSettlementRow = (id: string) => setSettlementRows(settlementRows.filter(r => r.id !== id));

  const calculateSum = (input: string): string => {
    try {
      if (!input) return '';
      // If it doesn't contain '+', just return the value if it's a number
      if (!input.includes('+')) {
        const val = parseFloat(input);
        return isNaN(val) ? '' : val.toString();
      }
      const parts = input.split('+').map(p => p.trim());
      const sum = parts.reduce((acc, part) => {
        const val = parseFloat(part);
        return acc + (isNaN(val) ? 0 : val);
      }, 0);
      return sum > 0 ? sum.toString() : '';
    } catch (e) {
      return '';
    }
  };

  const addExpenditureRow = () => setExpenditureSubRows([...expenditureSubRows, { id: Date.now().toString() + Math.random(), budgetHead: '', subHead: '', budget: '', expenditure: '', autoSum: '' }]);
  const removeExpenditureRow = (id: string) => setExpenditureSubRows(expenditureSubRows.filter(r => r.id !== id));
 
   const formatDMY = (value: string | Date | null | undefined) => {
     if (!value) return "";
     const d = new Date(value);
     if (isNaN(d.getTime())) return "";
     const day = String(d.getDate()).padStart(2, "0");
     const month = String(d.getMonth() + 1).padStart(2, "0");
     const year = d.getFullYear();
     return `${day}.${month}.${year}`;
   };
 
   const numberToIndianWords = (num: number): string => {
     if (num === 0) return "Zero rupees only";
     const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
     const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
     const inWordsBelowThousand = (n: number): string => {
       let str = "";
       if (n > 99) { str += a[Math.floor(n / 100)] + " hundred "; n %= 100; }
       if (n > 19) { str += b[Math.floor(n / 10)]!.toLowerCase() + " "; n %= 10; }
       if (n > 0) { str += a[n]!.toLowerCase().replace(/^./, c => c.toUpperCase()) + " "; }
       return str.trim();
     };
     let n = Math.floor(num);
     let result = "";
     const crore = Math.floor(n / 10000000);
     if (crore) { result += inWordsBelowThousand(crore) + " crore "; n %= 10000000; }
     const lakh = Math.floor(n / 100000);
     if (lakh) { result += inWordsBelowThousand(lakh) + " lakh "; n %= 100000; }
     const thousand = Math.floor(n / 1000);
     if (thousand) { result += inWordsBelowThousand(thousand) + " thousand "; n %= 1000; }
     if (n > 0) { result += inWordsBelowThousand(n); }
     const titleCased = result.trim().replace(/\b\w/g, l => l.toUpperCase()).replace(/[A-Z]{2,}/g, m => m.charAt(0) + m.slice(1).toLowerCase());
     return titleCased + " Rupees only";
   };

   const MAX_AMOUNT = 999999999;
 
   const getSubcategoryLabel = (category: string) => {
     if (!category) return "Sub category";
     return category;
   };
 
   const isMultipleSelect = (type: string) => type === "Faculty_Team" || type === "Student_Team";
 
   const subcategoryList = (SUBCATEGORY_OPTIONS as any)[categoryType] ?? [];
   const hasSubcategories = subcategoryList.length > 0;
   const subcategoryOptions: OptionType[] = subcategoryList.map((s: string) => ({ value: s, label: s }));
 
   const extraDropdownVisible = primaryHead === 'Events & Competitions' || primaryHead === 'Meetings & Audits';

  const addPayeeRow = () => setPayeeRows([...payeeRows, createPayeeRow()]);
  const removePayeeRow = (id: string) => setPayeeRows(prev => prev.length > 1 ? prev.filter(r => r.id !== id) : prev);

  const handlePayeeBillUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setUploadedPayeeBills(prev => [...prev, ...files]);
    }
  };

  const removePayeeBill = (index: number) => {
    setUploadedPayeeBills(prev => prev.filter((_, i) => i !== index));
  };

  const [alertConfig, setAlertConfig] = useState<{
    show: boolean;
    message: React.ReactNode;
    type: AlertType;
    title?: string;
    onConfirm?: () => void;
    showCancel?: boolean;
    confirmText?: string;
  }>({
    show: false,
    message: "",
    type: "info"
  });

  const showAlert = (message: React.ReactNode, type: AlertType = "info", title?: string, showCancel = false, confirmText = "OK", onConfirm?: () => void) => {
    setAlertConfig({ show: true, message, type, title, onConfirm, showCancel, confirmText });
  };

  const closeAlert = () => setAlertConfig(prev => ({ ...prev, show: false }));

  // ── Auto-fill logged-in user on mount ────────────────────────────────────
  useEffect(() => {
    const fetchCurrentEmployee = async () => {
      try {
        const response = await authenticityUtility.get('/expenditure/me') as {
          status: string;
          data: {
            employee_id: number;
            name: string;
            designation: string;
            department: string;
            email: string;
            mobile: string;
          };
        };
        if (response.status === 'success' && response.data) {
          const emp = response.data;
          setEmployeeId(emp.employee_id);
          setApplicantName(emp.name?.trim() || '');
          setApplicantSearchQuery(emp.name?.trim() || '');
          setDesignation(emp.designation || '');
          setDepartment(emp.department || '');
          setEmail(emp.email || '');
          setMobile(emp.mobile || '');
          setIsExternalApplicant(false);
        }
      } catch (error) {
        // No employee record for this user — leave fields empty for manual entry
        console.info('No employee record found for current user; manual entry required.');
      }
    };

    fetchCurrentEmployee();
  }, []);

  // Search applicant handler
  const handleApplicantSearch = async (query: string) => {
    setApplicantSearchQuery(query);
    // Allow empty query to fetch initial list
    // if (query.length < 2) { ... } <- Removed restriction
    try {
      const response = await authenticityUtility.get(`/expenditure/search-applicant?q=${encodeURIComponent(query)}`) as { status: string; data: Array<{ employee_id: number; name: string; designation: string; department: string; email: string; mobile: string; employee_type: string }> };
      if (response.status === 'success') {
        setApplicantSearchResults(response.data || []);
        setShowApplicantDropdown(true);
      }
    } catch (error) {
      console.error('Error searching applicant:', error);
    }
  };

  // Select applicant from search results
  const handleSelectApplicant = (emp: { employee_id: number; name: string; designation: string; department: string; email: string; mobile: string }) => {
    setEmployeeId(emp.employee_id);
    setApplicantName(emp.name.trim());
    setDesignation(emp.designation || '');
    setDepartment(emp.department || '');
    setEmail(emp.email || '');
    setMobile(emp.mobile || '');
    setIsExternalApplicant(false);
    setShowApplicantDropdown(false);
    setApplicantSearchQuery(emp.name.trim()); // Show selected name in input
  };

  // Switch to external applicant mode
  const handleAddExternalApplicant = () => {
    setIsExternalApplicant(true);
    setEmployeeId(null);
    setApplicantName('');
    setDesignation('');
    setDepartment('');
    setEmail('');
    setMobile('');
    setShowApplicantDropdown(false);
  };

  const getSubHeadOptions = (budgetHead: string | number): string[] =>
    SUB_HEAD_BY_BUDGET_HEAD[String(budgetHead)] ?? [];
  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    pageStyle: `
     @media print {
  @page {
    size: A4;
    margin: 15mm;
  }
  
  .preview-footer {
    position: running(footer);
    bottom: 0;
  }
  
  .preview-content {
    page-break-after: avoid;
  }
}

    `,
    documentTitle: "Expenditure_Approval_Request",
  });
  const generatePDF = async (): Promise<void> => {
    try {
      setIsLoading(true);

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 12;
      let yPos = 10;

      const tableWidth = pageWidth - margin * 2;

      // ======= HEADER TABLE (3 cells: Logo | College Name | FINANCE) =======
      let compressedLogo: string | null = null;
      try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = KSRCTLogo;
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          setTimeout(resolve, 2000);
        });

        const logoCanvas = document.createElement('canvas');
        const targetSize = 100;
        logoCanvas.width = targetSize;
        logoCanvas.height = targetSize;
        const ctx = logoCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetSize, targetSize);
          ctx.drawImage(img, 0, 0, targetSize, targetSize);
          compressedLogo = logoCanvas.toDataURL('image/jpeg', 0.7);
        }
      } catch {
        // If logo fails, skip it
      }

      // Create header table with borders
      autoTable(pdf, {
        startY: yPos,
        margin: { left: margin, right: margin },
        theme: 'grid',
        tableWidth: tableWidth,
        styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.3, valign: 'middle' },
        columnStyles: {
          0: { cellWidth: 22, halign: 'center' },
          1: { cellWidth: tableWidth - 22 - 22, halign: 'center' },
          2: { cellWidth: 22, halign: 'center' }
        },
        body: [[
          { content: '', styles: { minCellHeight: 22 } },
          { content: '', styles: { minCellHeight: 22 } },
          { content: 'EXPENDITURE', styles: { fontStyle: 'bold', fontSize: 10 } }
        ]],
        didDrawCell: (data: any) => {
          // Draw logo in first cell
          if (data.column.index === 0 && data.row.index === 0 && compressedLogo) {
            const logoSize = 15;
            const x = data.cell.x + (data.cell.width - logoSize) / 2;
            const y = data.cell.y + (data.cell.height - logoSize) / 2;
            pdf.addImage(compressedLogo, 'JPEG', x, y, logoSize, logoSize);
          }
          // Draw college name with mixed styling in middle cell
          if (data.column.index === 1 && data.row.index === 0) {
            const cellCenterX = data.cell.x + data.cell.width / 2;
            const cellCenterY = data.cell.y + data.cell.height / 2;

            // Bold college name
            pdf.setFontSize(11);
            pdf.setFont('helvetica', 'bold');
            pdf.text('K.S.RANGASAMY COLLEGE OF TECHNOLOGY', cellCenterX, cellCenterY - 4, { align: 'center' });

            // Normal font for Autonomous and address
            pdf.setFontSize(9);
            pdf.setFont('helvetica', 'normal');
            pdf.text('(Autonomous)', cellCenterX, cellCenterY + 1, { align: 'center' });
            pdf.text('Tiruchengode - 637 215, Namakkal Dt. Tamil Nadu', cellCenterX, cellCenterY + 6, { align: 'center' });
          }
        }
      });

      yPos = (pdf as any).lastAutoTable.finalY + 6;

      // Title - centered and larger
      pdf.setFontSize(13);
      pdf.setFont('helvetica', 'bold');
      pdf.text('APPLICATION FOR EXPENDITURE APPROVAL', pageWidth / 2, yPos, { align: 'center' });
      yPos += 6;

      // ======= BUILD MAIN CONTENT AS ONE CONTINUOUS TABLE =======
      const formattedDate = date ? formatDMY(date) : '';
      const beneficiaryText = categoryType + (hasSubcategories && categoryItem ? ' - ' + categoryItem : '');
      const headOfAccountsText = primaryHead + (extraDropdownVisible && eventSubHead ? ' - ' + eventSubHead : '');
      const budgetProposedText = isBudgetProposed === 'Yes'
        ? 'Yes | Amount: Rs. ' + (amountProposed || '0.00') + ' | Balance: Rs. ' + (balanceAmount || '0.00')
        : 'Not Proposed';

      // Build main body rows
      const mainTableBody: any[] = [
        // Applicant info
        ['Name', applicantName || '', 'Date', formattedDate],
        ['Department', department || '', 'Designation', designation || ''],
        ['Email', email || '', 'Mobile', mobile || ''],
        [{ content: 'Beneficiary', styles: { fontStyle: 'bold' } }, { content: beneficiaryText, colSpan: 3 }],
        [{ content: 'Description', styles: { fontStyle: 'bold' } }, { content: description || '', colSpan: 3 }],
        [{ content: 'Head of Accounts', styles: { fontStyle: 'bold' } }, { content: headOfAccountsText, colSpan: 3 }],
        [{ content: 'Proposed in Budget', styles: { fontStyle: 'bold' } }, { content: budgetProposedText, colSpan: 3 }],
      ];

      // Main info table
      autoTable(pdf, {
        startY: yPos,
        margin: { left: margin, right: margin },
        theme: 'grid',
        tableWidth: tableWidth,
        styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.25 },
        columnStyles: {
          0: { cellWidth: 38, fontStyle: 'bold' },
          1: { cellWidth: 75 },
          2: { cellWidth: 22, fontStyle: 'bold' },
          3: { cellWidth: tableWidth - 38 - 75 - 22 }
        },
        body: mainTableBody,
      });

      yPos = (pdf as any).lastAutoTable.finalY; // NO gap

      // ======= BUDGET TABLE =======
      const budgetTableBody = budgetRows.map((row, index) => [
        (index + 1).toString(),
        row.category || '',
        row.head || '',
        'Rs. ' + Number(row.amount || 0).toFixed(2)
      ]);
      budgetTableBody.push([
        { content: 'Total Budget:', colSpan: 3, styles: { fontStyle: 'bold', halign: 'right' as const } } as any,
        { content: 'Rs. ' + totalBudget.toFixed(2), styles: { fontStyle: 'bold' } }
      ]);

      autoTable(pdf, {
        startY: yPos,
        margin: { left: margin, right: margin },
        theme: 'grid',
        tableWidth: tableWidth,
        styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.25 },
        columnStyles: {
          0: { cellWidth: 12, halign: 'center' },
          1: { cellWidth: 45 },
          2: { cellWidth: 65 },
          3: { cellWidth: tableWidth - 12 - 45 - 65, halign: 'right' }
        },
        body: [
          [{ content: 'S.No', styles: { fontStyle: 'bold', halign: 'center', fillColor: [245, 245, 245] } },
          { content: 'Budget Head', styles: { fontStyle: 'bold', halign: 'center', fillColor: [245, 245, 245] } },
          { content: 'Sub Head', styles: { fontStyle: 'bold', halign: 'center', fillColor: [245, 245, 245] } },
          { content: 'Amount', styles: { fontStyle: 'bold', halign: 'center', fillColor: [245, 245, 245] } }],
          ...budgetTableBody
        ],
      });

      yPos = (pdf as any).lastAutoTable.finalY; // NO gap

      // Amount in words
      const amountInWords = numberToIndianWords(totalBudget)
        .replace(/\b\w/g, l => l.toUpperCase())
        .replace(/([A-Z])(?=[A-Z][a-z])/, '$1 ')
        .replace(/[A-Z]{2,}/g, m => m.charAt(0) + m.slice(1).toLowerCase());

      autoTable(pdf, {
        startY: yPos,
        margin: { left: margin, right: margin },
        theme: 'grid',
        tableWidth: tableWidth,
        styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.25, halign: 'center' },
        body: [['Rupees in Words: ' + amountInWords]],
      });

      yPos = (pdf as any).lastAutoTable.finalY; // NO gap

      // ======= INCOME SECTION =======
      if (showIncomeSection) {
        const incomeTableBody = incomeRows.flatMap((row, index) => ([
          [
            { content: String(index + 1), styles: { halign: 'center' } },
            { content: row.incomeSource || '' },
            { content: row.contribution || '' },
            { content: row.amount ? `Rs. ${row.amount}` : '' },
            { content: row.status || '' },
          ],
          [
            { content: 'Credit Account', colSpan: 2, styles: { fontStyle: 'bold', fillColor: [245, 245, 245] } },
            { content: row.creditAccount || '', colSpan: 3 },
          ],
        ]));

        autoTable(pdf, {
          startY: yPos,
          margin: { left: margin, right: margin },
          theme: 'grid',
          tableWidth: tableWidth,
          styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.25 },
          head: [[
            'S.No',
            'Income Source',
            'Contribution',
            'Amount',
            'Status',
          ]],
          headStyles: { fillColor: [245, 245, 245], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center' },
          columnStyles: {
            0: { cellWidth: 12, halign: 'center' },
            1: { cellWidth: 55 },
            2: { cellWidth: 30, halign: 'center' },
            3: { cellWidth: 30, halign: 'right' },
            4: { cellWidth: tableWidth - 12 - 55 - 30 - 30 },
          },
          body: incomeTableBody as any,
        });

        yPos = (pdf as any).lastAutoTable.finalY; // NO gap
      }

      // ======= DIRECTOR'S SECTION =======
      autoTable(pdf, {
        startY: yPos,
        margin: { left: margin, right: margin },
        theme: 'grid',
        tableWidth: tableWidth,
        styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.25 },
        columnStyles: {
          0: { cellWidth: 38, fontStyle: 'bold' },
          1: { cellWidth: 100 },
          2: { cellWidth: tableWidth - 38 - 100 }
        },
        body: [
          [{ content: 'For Office use of Director - Finance and Purchase', colSpan: 3, styles: { fontStyle: 'bold', halign: 'center', fillColor: [245, 245, 245] } }],
          [{ content: 'Comments', styles: { fontStyle: 'bold', minCellHeight: 12 } }, { content: directorComments || '', colSpan: 2, styles: { minCellHeight: 12 } }],
          [{ content: 'Status', styles: { fontStyle: 'bold' } }, 'Recommended / Not Recommended', ''],
        ],
      });

      yPos = (pdf as any).lastAutoTable.finalY; // NO gap

      // ======= PRINCIPAL'S SECTION =======
      const principalStatusText = totalBudget > 10000 ? 'Recommended / Not Recommended' : 'Approved / Not Approved';

      autoTable(pdf, {
        startY: yPos,
        margin: { left: margin, right: margin },
        theme: 'grid',
        tableWidth: tableWidth,
        styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.25 },
        columnStyles: {
          0: { cellWidth: 38, fontStyle: 'bold' },
          1: { cellWidth: 100 },
          2: { cellWidth: tableWidth - 38 - 100 }
        },
        body: [
          [{ content: "Principal's Approval", colSpan: 3, styles: { fontStyle: 'bold', halign: 'center', fillColor: [245, 245, 245] } }],
          [{ content: 'Comments', styles: { fontStyle: 'bold', minCellHeight: 12 } }, { content: principalComments || '', colSpan: 2, styles: { minCellHeight: 12 } }],
          [{ content: 'Status', styles: { fontStyle: 'bold' } }, principalStatusText, ''],
        ],
      });

      yPos = (pdf as any).lastAutoTable.finalY; // NO gap

      // ======= PRIORITY & CHAIRMAN'S SECTION (only if totalBudget > 10000) =======
      if (totalBudget > 10000) {
        autoTable(pdf, {
          startY: yPos,
          margin: { left: margin, right: margin },
          theme: 'grid',
          tableWidth: tableWidth,
          styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.25 },
          columnStyles: {
            0: { cellWidth: 38, fontStyle: 'bold' },
            1: { cellWidth: 100 },
            2: { cellWidth: tableWidth - 38 - 100 }
          },
          body: [
            [{ content: 'Priority', styles: { fontStyle: 'bold' } }, '[ ] Routine      [ ] Urgent      [ ] Most Urgent', ''],
            [{ content: "Chairman's Approval", colSpan: 3, styles: { fontStyle: 'bold', halign: 'center', fillColor: [245, 245, 245] } }],
            [{ content: 'Comments', styles: { fontStyle: 'bold', minCellHeight: 12 } }, { content: chairmanComments || '', colSpan: 2, styles: { minCellHeight: 12 } }],
            [{ content: 'Status', styles: { fontStyle: 'bold' } }, 'Approved / Not Approved', ''],
          ],
        });
      }

      // Add page numbers
      const totalPages = pdf.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        pdf.setFontSize(9);
        pdf.setFont('helvetica', 'normal');
        pdf.text('Page ' + i, pageWidth - margin, pdf.internal.pageSize.getHeight() - 6, { align: 'right' });
      }

      pdf.save('ExpenditureApprovalRequest.pdf');
    } catch (error) {
      console.error('Error generating PDF:', error);
      showAlert('Error generating PDF. Please try again.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const formatSelections = (selections: SelectOption[]): string => {
    return selections.map(sel => sel.value).join(', ') || '';
  };

  const handleAddRow = () => {
    const firstRowCategory = budgetRows[0]?.category || '';

    setBudgetRows(prev => [
      ...prev,
      {
        category: firstRowCategory,
        head: '',
        amount: ''
      }
    ]);
  };

  const handleDeleteRow = (index: number): void => {
    const updated = budgetRows.filter((_, i) => i !== index);
    setBudgetRows(updated.length ? updated : [{ category: 'Individual', head: '', amount: '' }]);
  };

  const handleBudgetChange = (index: number, field: keyof BudgetRow, value: string) => {
    const updated = [...budgetRows];
    if (field === 'category') {
      updated[index] = { ...updated[index], category: value, head: '' };
    } else if (field === 'amount') {
      let num = Number(value) || 0;
      if (num > MAX_AMOUNT) num = MAX_AMOUNT;
      updated[index][field] = num.toString();
    } else {
      updated[index][field] = value;
    }
    setBudgetRows(updated);
  };

  const handleAddIncomeRow = () => {
    setIncomeRows((prev) => [...prev, createIncomeRow()]);
  };

  const handleDeleteIncomeRow = (id: string) => {
    setIncomeRows((prev) => (prev.length === 1 ? prev : prev.filter((row) => row.id !== id)));
  };

  const handleIncomeRowChange = (id: string, field: keyof IncomeRow, value: string) => {
    setIncomeRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const totalBudget = budgetRows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const actionCell: CSSProperties = {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '10px',
  };

  const iconBtn: CSSProperties = {
    width: '44px',
    height: '44px',
    borderRadius: '50%',
    border: 'none',
    background: '#f0f7ff',
    color: '#0069ab',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '18px',
    transition: 'all 0.3s ease',
  };

  const deleteIconBtn: CSSProperties = {
    ...iconBtn,
    background: '#fff5f5',
    color: '#ff4d4f',
    alignItems:'center'
  };

  const inputStyle: CSSProperties = {
    border: '1px solid #ced4da',
    borderRadius: '0.25rem',
    padding: '6px 8px',
    fontSize: '0.95rem',
    width: '100%',
    fontFamily: 'inherit',
  };
  const incomeHeaderStyle: CSSProperties = {
    padding: '10px',
    border: '1px solid #e0e0e0',
    backgroundColor: '#eaf2ff',
    textAlign: 'center',
    fontWeight: 600,
    color: '#374151',
  };
  const incomeCellStyle: CSSProperties = {
    padding: '8px',
    border: '1px solid #e0e0e0',
    textAlign: 'center',
    
  };
  const incomeSubRowLabelStyle: CSSProperties = {
    padding: '8px',
    border: '1px solid #e0e0e0',
    backgroundColor: '#eaf2ff',
    textAlign: 'center',
    fontWeight: 600,
    color: '#374151',
  };

  const renderPayeeDetails = () => {
    if (showBulkNEFT) {
      return (
        <div className="payee-details-card">
          <div className="payee-details-header">
            <h5 className="payee-details-title">Bulk NEFT</h5>
            <div className="payee-details-actions">
              <button
                className="payee-toolbar-btn payee-toolbar-btn-secondary"
                onClick={() => setShowBulkNEFT(false)}
              >
                Back To Payee Details
              </button>
            </div>
          </div>

          <div className="bulk-neft-panel">
            <div className="bulk-neft-file-name">
              <p>No Bulk NEFT file uploaded yet.</p>
            </div>
            <div className="bulk-neft-actions">
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  className="payee-row-btn"
                  style={{ backgroundColor: '#0069ab', color: 'white' }}
                  title="Upload"
                >
                  <Upload size={20} />
                </button>
                <button
                  className="payee-row-btn"
                  style={{ backgroundColor: '#629ac4', color: 'white' }}
                  title="View"
                >
                  <Eye size={20} />
                </button>
                <button
                  className="payee-row-btn"
                  style={{ backgroundColor: '#fff5f5', color: '#ff4d4f' }}
                  title="Delete"
                >
                  <Trash2 size={20} />
                </button>
              </div>
              <button
                className="payee-toolbar-btn payee-toolbar-btn-secondary"
                style={{ color: '#ff4d4f', gap: '6px' }}
              >
                <Download size={18} /> Download Template
              </button>
            </div>
          </div>

          <div className="payee-footer-grid" style={{ marginTop: '20px' }}>
            <div className="payee-footer-input-wrap">
              <span className="payee-footer-input-label">Debit Account</span>
              <input
                className="payee-footer-input"
                value={paymentDetails.debitAccount}
                onChange={(e) => setPaymentDetails({ ...paymentDetails, debitAccount: e.target.value })}
                placeholder="Enter debit account details"
              />
            </div>
            <label className="payee-upload-label">
              <span><Upload size={18} /> Bills Upload</span>
              <input
                type="file"
                className="payee-upload-input"
                multiple
                onChange={handlePayeeBillUpload}
              />
            </label>
          </div>
        </div>
      );
    }

    return (
      <div className="payee-details-card">
        <div className="payee-details-header">
          <h5 className="payee-details-title">Payee Details</h5>
          <div className="payee-details-actions">
            <button className="payee-toolbar-btn" onClick={() => setShowAddPayeeModal(true)}>Add Payee</button>
            <button
              className="payee-toolbar-btn payee-toolbar-btn-secondary"
              onClick={() => setShowBulkNEFT(true)}
            >
              Bulk NEFT
            </button>
          </div>
        </div>

        <div className="payee-table-wrapper">
          <table className="payee-details-table">
            <thead>
              <tr>
                <th className="payee-col-sno">S.No</th>
                <th>Payee Details</th>
                <th style={{ width: '25%' }}>Transaction</th>
                <th className="payee-col-action">Action</th>
              </tr>
            </thead>
            <tbody>
              {payeeRows.map((row, index) => (
                <tr key={row.id}>
                  <td className="payee-sno-cell">{index + 1}</td>
                  <td>
                    <div className="payee-details-grid">
                      <input
                        className="payee-field"
                        placeholder="<<Payee Name>>"
                        value={row.payeeName}
                        onChange={(e) => {
                          const updated = payeeRows.map(r => r.id === row.id ? { ...r, payeeName: e.target.value } : r);
                          setPayeeRows(updated);
                        }}
                      />
                      <input
                        className="payee-field"
                        placeholder="<<Account No.>>"
                        value={row.accountNo}
                        onChange={(e) => {
                          const value = e.target.value;
                          const updated = payeeRows.map(r => r.id === row.id ? { ...r, accountNo: value } : r);
                          setPayeeRows(updated);
                        }}
                        onBlur={() => handlePayeeRowBlur(row.id, row.accountNo, row.ifsc)}
                      />
                      <input
                        className="payee-field"
                        placeholder="<<Bank Name>>"
                        value={row.bankName}
                        onChange={(e) => {
                          const updated = payeeRows.map(r => r.id === row.id ? { ...r, bankName: e.target.value } : r);
                          setPayeeRows(updated);
                        }}
                      />
                      <input
                        className="payee-field"
                        placeholder="<<IFSC>>"
                        value={row.ifsc}
                        onChange={(e) => {
                          const value = e.target.value;
                          const updated = payeeRows.map(r => r.id === row.id ? { ...r, ifsc: value } : r);
                          setPayeeRows(updated);
                        }}
                        onBlur={() => handlePayeeRowBlur(row.id, row.accountNo, row.ifsc)}
                      />
                      <input
                        className="payee-field"
                        placeholder="<<Branch Name>>"
                        style={{ gridColumn: 'span 2' }}
                        value={row.branchName}
                        onChange={(e) => {
                          const updated = payeeRows.map(r => r.id === row.id ? { ...r, branchName: e.target.value } : r);
                          setPayeeRows(updated);
                        }}
                      />
                    </div>
                  </td>
                  <td>
                    <div className="payee-stack">
                      <input
                        className="payee-field"
                        placeholder="<<Amount>>"
                        value={row.amount}
                        onChange={(e) => {
                          const updated = payeeRows.map(r => r.id === row.id ? { ...r, amount: e.target.value } : r);
                          setPayeeRows(updated);
                        }}
                      />
                      <CustomDropdown
                        options={toOptions(PAYMENT_MODE_OPTIONS)}
                        value={getSelectedOption(row.mode, toOptions(PAYMENT_MODE_OPTIONS))}
                        onChange={(opt) => {
                          const selected = opt as OptionType | null;
                          const updated = payeeRows.map(r => r.id === row.id ? { ...r, mode: selected?.value ? String(selected.value) : '' } : r);
                          setPayeeRows(updated);
                        }}
                        placeholder="<<Mode>>"
                        
                      />
                    </div>
                  </td>
                  <td style={{ borderBottom: 'none', verticalAlign: 'middle', textAlign: 'center' }}>
                    <div className="payee-row-actions">
                      <button
                        className="payee-row-btn"
                        disabled={!row.payeeName || !row.accountNo || !row.bankName || !row.ifsc || !row.branchName || !row.amount || !row.mode}
                        onClick={(e) => { e.preventDefault(); addPayeeRow(); }}
                        title={(!row.payeeName || !row.accountNo || !row.bankName || !row.ifsc || !row.branchName || !row.amount || !row.mode) ? "Please fill all fields to add a new row" : "Add Row"}
                        style={{
                          opacity: (!row.payeeName || !row.accountNo || !row.bankName || !row.ifsc || !row.branchName || !row.amount || !row.mode) ? 0.5 : 1,
                          cursor: (!row.payeeName || !row.accountNo || !row.bankName || !row.ifsc || !row.branchName || !row.amount || !row.mode) ? 'not-allowed' : 'pointer'
                        }}
                      >
                        <Plus size={20} />
                      </button>
                      {payeeRows.length > 1 && (
                        <button
                          className="payee-row-btn payee-row-btn-delete"
                          onClick={(e) => { e.preventDefault(); removePayeeRow(row.id); }}
                          title="Delete Row"
                        >
                          <X size={20} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="payee-footer-grid">
          <div className="payee-footer-input-wrap">
            <span className="payee-footer-input-label">Debit Account</span>
            <input
              className="payee-footer-input"
              value={paymentDetails.debitAccount}
              onChange={(e) => setPaymentDetails({ ...paymentDetails, debitAccount: e.target.value })}
              placeholder=""
            />
          </div>
          <label className="payee-upload-label">
            <span><Upload size={18} /> Bills Upload</span>
            <input
              type="file"
              className="payee-upload-input"
              multiple
              onChange={handlePayeeBillUpload}
            />
          </label>
        </div>

        {uploadedPayeeBills.length > 0 && (
          <div className="payee-uploaded-files">
            <div className="payee-uploaded-files-header">
              <span>S.No</span>
              <span>Uploaded File</span>
              <span>Action</span>
            </div>
            {uploadedPayeeBills.map((file, i) => (
              <div key={i} className="payee-uploaded-file-row">
                <span className="payee-uploaded-file-index">{i + 1}</span>
                <span className="payee-uploaded-file-name" title={file.name}>{file.name}</span>
                <div className="payee-upload-actions">
                  <button
                    className="payee-upload-view-btn"
                    onClick={(e) => { e.preventDefault(); if (file) window.open(URL.createObjectURL(file), '_blank'); }}
                  >
                    <Eye size={16} />
                  </button>
                  <button
                    className="payee-upload-view-btn payee-upload-delete-btn"
                    onClick={(e) => { e.preventDefault(); removePayeeBill(i); }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const handleSubmit = async (): Promise<void> => {
    try {
      const primaryIncomeRow = showIncomeSection ? incomeRows[0] : undefined;
      const payload = {
        // For staff: send employee_id, for external: send applicant details
        employee_id: isExternalApplicant ? null : employeeId,
        applicant_name: isExternalApplicant ? applicantName : null,
        designation: isExternalApplicant ? designation : null,
        department: isExternalApplicant ? department : null,
        email: isExternalApplicant ? email : null,
        mobile: isExternalApplicant ? mobile : null,

        request_date: date,
        request_type: activeTab,
        description,

        beneficiary_type: categoryType,
        beneficiary_value: categoryItem,

        primary_head: primaryHead,
        event_sub_head: eventSubHead,

        is_budget_proposed: isBudgetProposed,
        proposed_amount: amountProposed || null,
        balance_amount: balanceAmount || null,

        income_type: primaryIncomeRow?.incomeSource || '',
        income_status: primaryIncomeRow?.creditAccount || '',
        income_amount_type: primaryIncomeRow?.contribution || '',
        credit_status: primaryIncomeRow?.status || '',
        debit_status: debitStatus,
        partial_amount: primaryIncomeRow?.amount || null,
        income_rows: showIncomeSection ? incomeRows : [],
        advance_rows: activeTab === 'Advance' ? advanceRows : [],
        settlement_rows: activeTab === 'Settlement' ? settlementRows : [],
        expenditure_rows: activeTab === 'Expenditure' ? expenditureSubRows : [],
        
        // Payee & Payment Details
        payee_rows: payeeRows,
        show_bulk_neft: showBulkNEFT,
        payment_details: paymentDetails,
      };

      const result = await authenticityUtility.post('/expenditure', payload) as { status: string; message?: string };

      if (result.status !== 'success') {
        showAlert(result.message || 'Submission failed', 'error');
        return;
      }

      showAlert('Expenditure request submitted successfully', 'success');

      // ✅ Reset AFTER successful submit
      handleReset(true);
    } catch (error) {
      console.error('Expenditure submit error:', error);
      showAlert('Something went wrong while submitting', 'error');
    }
  };

  const handleReset = (force = false): void => {
    const performReset = () => {
      setApplicantName('');
      setDate('');
      setDesignation('');
      setMobile('');
      setEmail('');
      setDepartment('');
      setDescription('');
      setDirectorComments('');
      setDirectorStatus('');
      setPrincipalComments('');
      setPrincipalStatus('');
      setPrincipalPriority('');
      setChairmanComments('');
      setChairmanStatus('');
      setCategoryType('');
      setCategoryItem('');
      setPrimaryHead('');
      setEventSubHead('');
      setDebitStatus('');
      setBalanceAmount('');
      setIsBudgetProposed('');
      setBudgetRows([{ category: '', head: '', amount: '' }]);
      setAmountProposed("");
      setShowIncomeSection(false);
      setIncomeRows([createIncomeRow()]);
      setPayeeRows([createPayeeRow()]);
      setShowBulkNEFT(false);
      setPaymentDetails({
        mode: '',
        refNo: '',
        date: new Date().toISOString().split('T')[0],
        status: 'Pending',
        debitAccount: ''
      });
    };

    if (force) {
      performReset();
    } else {
      showAlert(
        'Are you sure you want to reset the form?',
        'warning',
        'Confirm Reset',
        true,
        'Reset',
        () => {
          closeAlert();
          performReset();
        }
      );
    }
  };

   // Helper functions previously here moved to top

// Tag
const [selectedTag, setSelectedTag] = useState<string>('');
const handleBeneficiarySearch = async (query: string) => {
  setBeneficiarySearchQuery(query);
  try {
    let typeParam = '';
    if (categoryType === 'Individual Faculty') typeParam = '&type=Teaching';
    else if (categoryType === 'Individual Staff') typeParam = '&type=Non-Teaching';
    const response = await (authenticityUtility as any).get(
      `/expenditure/search-applicant?q=${encodeURIComponent(query)}${typeParam}`
    ) as any;
    if (response.status === 'success') {
      setBeneficiarySearchResults(response.data);
      setShowBeneficiaryDropdown(true);
    }
  } catch (error) {
    setBeneficiarySearchResults([]);
    setShowBeneficiaryDropdown(false);
  }
};

const handleSelectBeneficiary = (emp: { employeeid: number; name: string; designation: string; department: string }) => {
  setCategoryItem(emp.name.trim());
  setBeneficiaryEmployeeId(emp.employeeid);
  setBeneficiarySearchQuery(emp.name.trim());
  setShowBeneficiaryDropdown(false);
};

  const BudgetHeadModal = () => {
    if (!showBudgetHeadModal || !selectedBudgetHeadForModal) return null;

    const subHeads = SUB_HEAD_BY_BUDGET_HEAD[selectedBudgetHeadForModal] || [];

    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
      }}>
        <div style={{
          backgroundColor: '#fff',
          borderRadius: '16px',
          padding: '30px',
          maxWidth: '600px',
          maxHeight: '80vh',
          overflowY: 'auto',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
          border: '2px solid #0069ab',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '20px',
            borderBottom: '2px solid #0069ab',
            paddingBottom: '15px',
          }}>
            <h2 style={{
              margin: 0,
              color: '#0069ab',
              fontSize: '20px',
              fontWeight: 'bold',
            }}>
              {selectedBudgetHeadForModal}
            </h2>

          </div>

          {/* SubHeads List */}
          <div style={{ marginTop: '15px' }}>
            <h3 style={{
              color: '#495057',
              fontSize: '16px',
              marginBottom: '12px',
              fontWeight: '600',
            }}>
              Sub-Heads ({subHeads.length}):
            </h3>

            <ul style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
            }}>
              {subHeads.map((subHead, index) => (
                <li
                  key={index}
                  style={{
                    padding: '10px 12px',
                    marginBottom: '8px',
                    backgroundColor: index % 2 === 0 ? '#f8f9fa' : '#fff',
                    borderLeft: '4px solid #0069ab',
                    borderRadius: '6px',
                    color: '#333',
                    fontSize: '14px',
                    transition: 'all 0.2s ease',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLLIElement).style.backgroundColor = '#e9ecef';
                    (e.currentTarget as HTMLLIElement).style.paddingLeft = '16px';
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLLIElement).style.backgroundColor = index % 2 === 0 ? '#f8f9fa' : '#fff';
                    (e.currentTarget as HTMLLIElement).style.paddingLeft = '12px';
                  }}
                >
                  {subHead}
                </li>
              ))}
            </ul>
          </div>

          {/* Footer */}
          <div style={{
            marginTop: '20px',
            paddingTop: '15px',
            borderTop: '1px solid #e0e0e0',
            display: 'flex',
            justifyContent: 'flex-end',
          }}>
            <button
              onClick={() => setShowBudgetHeadModal(false)}
              style={{
                backgroundColor: '#0069ab',
                color: '#fff',
                border: 'none',
                padding: '10px 20px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                transition: 'all 0.3s ease',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#005492';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#0069ab';
              }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };


  useEffect(() => {
    if (showPreview && componentRef.current) {
      const contentHeight = componentRef.current.scrollHeight;
      const pageHeight = 270;
      setTotalPages(Math.ceil(contentHeight / pageHeight));
    }
  }, [showPreview, applicantName, department, totalBudget,]);
  const [showSearchModal, setShowSearchModal] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [expandedHead, setExpandedHead] = useState<string>('');
  const [activeSubHead, setActiveSubHead] = useState<string>('');
  const SearchBudgetModal = () => {
    if (!showSearchModal) return null;
    const query = searchTerm.trim().toLowerCase();
    const allData = BUDGET_HEAD_GROUPS.flatMap((g) =>
      g.options.map((head) => ({
        head,
        subheads: SUB_HEAD_BY_BUDGET_HEAD[head] || [],
      }))
    );

    const filteredData = allData
      .filter(({ head, subheads }) => {
        if (!query) return true;
        return (
          head.toLowerCase().includes(query) ||
          subheads.some((sub) => sub.toLowerCase().includes(query))
        );
      })
      .sort((a, b) => {
        if (!query) return 0;
        const aScore = a.head.toLowerCase().includes(query) ? 0 : 1;
        const bScore = b.head.toLowerCase().includes(query) ? 0 : 1;
        return aScore - bScore;
      });
    useEffect(() => {
      if (!expandedHead) return;

      const headBlock = document.querySelector(`[data-head="${expandedHead}"]`);
      if (!headBlock) return;
      let targetSub = activeSubHead;
      if (!targetSub && query) {
        const item = filteredData.find((x) => x.head === expandedHead);
        const match = item?.subheads.find((s) => s.toLowerCase().includes(query));
        if (match) targetSub = match;
      }

      if (!targetSub) return;
      setTimeout(() => {
        const el = headBlock.querySelector(`[data-subhead="${targetSub}"]`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 0);
    }, [expandedHead, activeSubHead, query]);


    return (
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(0,0,0,0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 10000,
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setShowSearchModal(false);
        }}
      >
        <div
          style={{
            backgroundColor: "#fff",
            borderRadius: "16px",
            padding: "30px",
            maxWidth: "700px",
            maxHeight: "80vh",
            overflowY: "auto",
            boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
            border: "2px solid #0069ab",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "20px",
            }}
          >
            <h2
              style={{
                margin: 0,
                color: "#0069ab",
                fontSize: "20px",
                fontWeight: "bold",
              }}
            >
              Search Budget Heads & Subheads
            </h2>

            <button
              onClick={() => setShowSearchModal(false)}
              style={{
                fontSize: "24px",
                cursor: "pointer",
                background: "none",
                border: "none",
              }}
            >
              ×
            </button>
          </div>

          {/* Search Bar */}
          <CustomInput
            name="searchTerm"
            type="text"
            value={searchTerm}
            onChange={(value) => {
              setSearchTerm(value);
              setActiveSubHead("");
            }}
            autoFocus={true}
            onClick={(e) => (e.currentTarget as HTMLInputElement).select()}
            placeholder="Type head or subhead"
            onFocus={(e) => (e.currentTarget.style.borderColor = "#0069ab")}
            onBlur={(e) => (e.currentTarget.style.borderColor = "#e0e0e0")}
          />

          {/* Results */}
          <div style={{ maxHeight: "400px", overflowY: "auto" }}>
            {filteredData.length > 0 ? (
              filteredData.map(({ head, subheads }) => {
                const isExpanded = expandedHead === head;
                const firstMatched =
                  query && subheads.find((s) => s.toLowerCase().includes(query));

                return (
                  <div
                    key={head}
                    data-head={head}
                    style={{
                      padding: "16px",
                      marginBottom: "12px",
                      borderRadius: "12px",
                      backgroundColor: "#f8f9fa",
                      borderLeft: "4px solid #0069ab",
                    }}
                  >
                    {/* Top row: head text selects+closes, caret toggles expand */}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "12px",
                        marginBottom: "8px",
                      }}
                    >
                      {/* Click head name => setPrimaryHead + close (no Select button) */}
                      <div
                        style={{ cursor: "pointer", fontWeight: "bold", fontSize: "16px" }}
                        title="Click to use this Head"
                        onClick={() => {
                          setPrimaryHead(head);
                          setShowSearchModal(false);
                        }}
                      >
                        {head}
                      </div>

                      {/* Caret => expand/collapse only */}
                      <div
                        style={{ cursor: "pointer", fontSize: "14px", color: "#666" }}
                        title="Expand / collapse subheads"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedHead(isExpanded ? "" : head);
                          setActiveSubHead(""); // allow jump-to-match on expand
                        }}
                      >
                        {subheads.length} subheads {isExpanded ? "▼" : "▶"}
                      </div>
                    </div>

                    {/* Preview line */}
                    <div style={{ fontSize: "14px", color: "#666" }}>
                      {subheads.slice(0, 3).join(", ")}
                      {subheads.length > 3 && !isExpanded && "..."}
                    </div>

                    {/* Expanded list */}
                    {isExpanded && (
                      <div
                        style={{
                          marginTop: "12px",
                          maxHeight: "170px",
                          overflowY: "auto",
                          borderTop: "1px solid #e0e0e0",
                          paddingTop: "12px",
                        }}
                      >
                        {subheads.map((subhead, idx) => {
                          const isHit =
                            (!!query && subhead.toLowerCase().includes(query)) ||
                            subhead === activeSubHead ||
                            subhead === firstMatched;

                          return (
                            <div
                              key={idx}
                              data-subhead={subhead}
                              style={{
                                padding: "8px 10px",
                                marginBottom: "6px",
                                backgroundColor: isHit ? "#e3f2fd" : "white",
                                borderRadius: "6px",
                                fontSize: "13px",
                                borderLeft: isHit ? "3px solid #0069ab" : "3px solid #28a745",
                                cursor: "pointer",
                              }}
                              title="Click to jump here (no dragging)"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPrimaryHead(head); // Set the main category
                                setEventSubHead(subhead); // Fill the sub-head field
                                setShowSearchModal(false); // Close the modal
                              }}
                            >
                              {subhead}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div style={{ textAlign: "center", padding: "40px", color: "#999" }}>
                No matches for "{searchTerm}"
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };
  
  const handleAddPayee = (payee: PayeeRow) => {
    setPayeeRows([...payeeRows, payee]);
  };

  return (
    <div className="expenditure-approval-body" style={{ padding: '0', backgroundColor: '#f0f6ff', minHeight: '100vh' }}>


      {!showPreview && (
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 20px 30px' }}>
          <div className="ea-applicantCard">

            {/* Collapsible Header */}
            <div
              className="ea-cardHeader"
              onClick={() => setIsApplicantCardOpen(!isApplicantCardOpen)}
            >
              <h5>Applicant Details</h5>
              <svg
                width="12" height="8" viewBox="0 0 12 8"
                className={`ea-card-toggle-arrow ${isApplicantCardOpen ? 'open' : ''}`}
              >
                <polyline points="1.5,1.5 6,5.5 10.5,1.5" stroke="#0069ab" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </svg>
            </div>

            {/* Collapsed view: show only name + date */}
            {!isApplicantCardOpen && (
              <div className="ea-cardContent">
                <div className="ea-row">
                  <div className="ea-col-7">
                    <div className="ea-formGroup" style={{ marginBottom: 0 }}>
                      <label>Applicant Name</label>
                      <input type="text" value={applicantName} disabled readOnly
                        className="ea-budget-input" style={{ cursor: 'pointer' }}
                        onClick={() => setIsApplicantCardOpen(true)} />
                    </div>
                  </div>
                  <div className="ea-col-5">
                    <div className="ea-formGroup" style={{ marginBottom: 0 }}>
                      <label>Date</label>
                      <input type="date" value={date} disabled readOnly
                        className="ea-budget-input" style={{ cursor: 'pointer' }}
                        onClick={() => setIsApplicantCardOpen(true)} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Expanded form */}
            {isApplicantCardOpen && (
            <div className="cardContent" style={{ padding: '20px' }}>

            <div className="row mb-3" style={{ marginBottom: '15px' }}>
              <div className="col-md-7">
                <div className="form-group" style={{ position: 'relative' }}>
                  <label style={{ fontSize: '14px', color: '#495057', marginBottom: '8px', fontWeight: '600', display: 'block' }}>
                    Applicant Name <span style={{ color: 'red' }}></span>
                    {isExternalApplicant && <span style={{ fontSize: '12px', color: '#6c757d', marginLeft: '8px' }}>(External)</span>}
                  </label>
                  <CustomInput
                    name="applicantName"
                    type="text"
                    value={isExternalApplicant ? applicantName : applicantSearchQuery}
                    onChange={(value) => {
                      if (isExternalApplicant) {
                        setApplicantName(value);
                      } else {
                        handleApplicantSearch(value);
                      }
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#0069ab';
                      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                      if (!isExternalApplicant && !showApplicantDropdown) {
                        handleApplicantSearch(applicantSearchQuery);
                      }
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e0e0e0';
                      e.currentTarget.style.boxShadow = 'none';
                      setTimeout(() => setShowApplicantDropdown(false), 200);
                    }}
                    placeholder={isExternalApplicant ? "Enter external applicant name" : "Search employee by name or ERP ID"}
                  />
                  {/* Search Results Dropdown */}
                  {showApplicantDropdown && applicantSearchResults.length > 0 && (
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      backgroundColor: '#fff',
                      border: '1px solid #e0e0e0',
                      borderRadius: '12px',
                      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
                      zIndex: 1000,
                      maxHeight: '250px',
                      overflowY: 'auto',
                      marginTop: '4px'
                    }}>
                      {/* Add External Option */}
                      <div
                        onMouseDown={(e) => { e.preventDefault(); handleAddExternalApplicant(); }}
                        style={{
                          padding: '10px 15px',
                          cursor: 'pointer',
                          backgroundColor: '#f8f9fa',
                          color: '#0069ab',
                          fontWeight: '600',
                          borderBottom: '2px solid #e0e0e0'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#e9ecef'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#f8f9fa'}
                      >
                        + Add External Applicant
                      </div>

                      {applicantSearchResults.map((emp) => (
                        <div
                          key={emp.employee_id}
                          onMouseDown={(e) => { e.preventDefault(); handleSelectApplicant(emp); }}
                          style={{
                            padding: '10px 15px',
                            cursor: 'pointer',
                            borderBottom: '1px solid #f0f0f0',
                            transition: 'background-color 0.2s'
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8f9fa'}
                          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#fff'}
                        >
                          <div style={{ fontWeight: '600', color: '#333' }}>{emp.name}</div>
                          <div style={{ fontSize: '12px', color: '#6c757d' }}>
                            {emp.designation} | {emp.department}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {/* No results message */}
                  {showApplicantDropdown && applicantSearchQuery.length >= 2 && applicantSearchResults.length === 0 && (
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      backgroundColor: '#fff',
                      border: '1px solid #e0e0e0',
                      borderRadius: '12px',
                      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
                      zIndex: 1000,
                      marginTop: '4px'
                    }}>
                      <div style={{ padding: '10px 15px', color: '#6c757d' }}>No employees found</div>
                      <div
                        onMouseDown={(e) => { e.preventDefault(); handleAddExternalApplicant(); }}
                        style={{
                          padding: '10px 15px',
                          cursor: 'pointer',
                          backgroundColor: '#f8f9fa',
                          color: '#0069ab',
                          fontWeight: '600',
                          borderTop: '1px solid #e0e0e0'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#e9ecef'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#f8f9fa'}
                      >
                        + Add External Applicant
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="col-md-5">
                <div className="form-group">
                  <label style={{ fontSize: '14px', color: '#495057', marginBottom: '8px', fontWeight: '600', display: 'block' }}>
                    Date<span style={{ color: 'red' }}></span>
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setDate(e.target.value)}
                    style={{
                      borderRadius: '12px',
                      border: '1px solid #e0e0e0',
                      padding: '10px 15px',
                      fontSize: '0.95rem',
                      width: '100%',
                      fontFamily: 'inherit',
                      backgroundColor: '#fcfdff',
                      transition: 'all 0.3s ease',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#0069ab';
                      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e0e0e0';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                    required
                  />
                </div>

              </div>

            </div>

            <div className="row md-3" style={{ marginBottom: '15px' }}>
              <div className="col-md-7">
                <div className="form-group">
                  <label style={{ fontSize: '14px', color: '#495057', marginBottom: '8px', fontWeight: '600', display: 'block' }}>Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setDepartment(e.target.value)}
                    style={{
                      borderRadius: '12px',
                      border: '1px solid #e0e0e0',
                      padding: '10px 15px',
                      fontSize: '0.95rem',
                      width: '100%',
                      fontFamily: 'inherit',
                      backgroundColor: '#fcfdff',
                      transition: 'all 0.3s ease',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#0069ab';
                      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e0e0e0';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                    placeholder="Department name"
                  />
                </div>

              </div>


              <div className="col-md-5">
                <div className="form-group">
                  <label style={{ fontSize: '14px', color: '#495057', marginBottom: '8px', fontWeight: '600', display: 'block' }}>Designation</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setDesignation(e.target.value)}
                    style={{
                      borderRadius: '12px',
                      border: '1px solid #e0e0e0',
                      padding: '10px 15px',
                      fontSize: '0.95rem',
                      width: '100%',
                      fontFamily: 'inherit',
                      backgroundColor: '#fcfdff',
                      transition: 'all 0.3s ease',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#0069ab';
                      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e0e0e0';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                    placeholder="e.g., Manager, Staff"
                  />
                </div>
              </div>
            </div>
            <div className="row mb-3" style={{ marginBottom: '15px' }}>
              <div className="col-md-7">
                <div className="form-group">
                  <label
                    style={{
                      fontSize: '14px',
                      color: '#495057',
                      marginBottom: '8px',
                      fontWeight: '600',
                      display: 'block',

                    }}
                  >
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{
                      borderRadius: '12px',
                      border: '1px solid #e0e0e0',
                      padding: '10px 15px',
                      fontSize: '0.95rem',
                      width: '100%',
                      fontFamily: 'inherit',
                      backgroundColor: '#fcfdff',
                      transition: 'all 0.3s ease',
                      outline: 'none'
                    }}

                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#0069ab';
                      e.currentTarget.style.boxShadow =
                        '0 0 0 3px rgba(0, 105, 171, 0.15)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e0e0e0';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                    placeholder="example@email.com"
                  />
                </div>
              </div>
              <div className="col-md-5">
                <div className="form-group">
                  <label style={{ fontSize: '14px', color: '#495057', marginBottom: '6px', fontWeight: '600', display: 'block' }}>Mobile <span style={{ color: 'red' }}>   </span></label>
                  <input
                    type="tel"
                    value={mobile}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setMobile(e.target.value)}
                    style={{
                      borderRadius: '12px',
                      border: '1px solid #e0e0e0',
                      padding: '10px 15px',
                      fontSize: '0.95rem',
                      width: '100%',
                      fontFamily: 'inherit',
                      backgroundColor: '#fcfdff',
                      transition: 'all 0.3s ease',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#0069ab';
                      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = '#e0e0e0';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                    placeholder="10 digit mobile"
                    pattern="[0-9]{10}"
                    required
                  />
                </div>
              </div>
            </div>

          </div>
            )}
          </div>
          <div style={{
            backgroundColor: '#fff',
            padding: '30px',
            borderRadius: '20px',
            marginBottom: '20px',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
          }}>

            <div className="row mb-3">
              <div className="col-md-13">
                <div className="form-group">
                  <label
                    style={{
                      fontSize: '14px',
                      color: '#495057',
                      marginBottom: '8px',
                      fontWeight: '600',
                      display: 'block',
                    }}
                  >

                  </label>

                  {/* REPLACE the entire beneficiary row with this: */}
<div className="row mb-3" style={{ alignItems: 'flex-start' }}>

  {/* Column 1: Beneficiary Type */}
  <div className="col-md-3">
    <div className="form-group">
      <label style={{ fontSize: 14, color: '#495057', marginBottom: 8, fontWeight: 600, display: 'block' }}>
        Beneficiary 
      </label>
      <CustomDropdown
        name="categoryType"
        options={toOptions(CATEGORY_TYPE_OPTIONS)}
        value={getSelectedOption(categoryType, toOptions(CATEGORY_TYPE_OPTIONS))}
        onChange={(option) => {
          const selected = option as OptionType | null;
          const next = selected?.value ? String(selected.value) : '';
          setCategoryType(next);
          setCategoryItem('');
          setCategorySelections([]);
          setBeneficiaryEmployeeId(null);
          setBeneficiarySearchQuery('');
          setBeneficiarySearchResults([]);
          setShowBeneficiaryDropdown(false);
          setSelectedTag('');
          if (next === 'Institution') setCategoryItem('K.S.Rangasamy College of Technology');
          else setCategoryItem('');
        }}
        placeholder="Select"
      
      />
    </div>
  </div>

  {/* Column 2: Dynamic field based on type */}
  <div className="col-md-6">

    {/* Faculty / Individual Staff — live search */}
    {['Individual Faculty', 'Individual Staff'].includes(categoryType) && (
      <div className="form-group" style={{ position: 'relative' }}>
        <label style={{ fontSize: 14, color: '#495057', marginBottom: 8, fontWeight: 600, display: 'block' }}>
          {categoryType === 'Individual Staff' ? 'Staff Name' : 'Faculty Name'}
        </label>
        <input
          type="text"
          value={beneficiarySearchQuery || categoryItem}
          onChange={(e) => {
            setCategoryItem(e.target.value);
            setBeneficiaryEmployeeId(null);
            setBeneficiarySearchQuery(e.target.value);
            handleBeneficiarySearch(e.target.value);
          }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = '#0069ab';
            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0,105,171,0.15)';
            if (!showBeneficiaryDropdown) handleBeneficiarySearch(beneficiarySearchQuery);
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = '#e0e0e0';
            e.currentTarget.style.boxShadow = 'none';
            setTimeout(() => setShowBeneficiaryDropdown(false), 200);
          }}
          placeholder={categoryType === 'Individual Staff' ? 'Search staff by name or ERP ID' : 'Search faculty by name or ERP ID'}
          style={{ borderRadius: 12, border: '1px solid #e0e0e0', padding: '10px 15px', fontSize: '0.95rem', width: '100%', backgroundColor: '#fcfdff', outline: 'none' }}
        />
        {/* Search Results Dropdown */}
        {showBeneficiaryDropdown && beneficiarySearchResults.length > 0 && (
          <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, backgroundColor: '#fff', border: '1px solid #e0e0e0', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', zIndex: 1001, maxHeight: 250, overflowY: 'auto', marginTop: 4 }}>
            {beneficiarySearchResults.map((emp) => (
              <div key={emp.employeeid} onMouseDown={(e) => { e.preventDefault(); handleSelectBeneficiary(emp); }}
                style={{ padding: '10px 15px', cursor: 'pointer', borderBottom: '1px solid #f0f0f0' }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8f9fa')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#fff')}>
                <div style={{ fontWeight: 600, color: '#333' }}>{emp.name}</div>
                <div style={{ fontSize: 12, color: '#6c757d' }}>{emp.designation} — {emp.department}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    )}

    {/* Institution — readonly */}
    {categoryType === 'Institution' && (
      <div className="form-group">
        <label style={{ fontSize: 14, color: '#495057', marginBottom: 8, fontWeight: 600, display: 'block' }}>Institution</label>
        <input type="text" value="K.S.Rangasamy College of Technology" readOnly
          style={{ borderRadius: 12, border: '1px solid #e0e0e0', padding: '10px 15px', fontSize: '0.95rem', width: '100%', backgroundColor: '#e9ecef', color: '#495057', cursor: 'not-allowed', outline: 'none' }} />
      </div>
    )}

    {/* Department / Centre / Cell / Club — subcategory dropdown or tag */}
    {hasSubcategories && (
      <div className="form-group">
        <label style={{ fontSize: 14, color: '#495057', marginBottom: 8, fontWeight: 600, display: 'block' }}>
          {getSubcategoryLabel(categoryType)}
        </label>
        {isMultipleSelect(categoryType) ? (
          <CustomTagInput
            name="categorySelections"
            value={categorySelections}
            onChange={(tags) => { setCategorySelections(tags); setCategoryItem(tags.join(', ')); }}
            suggestions={subcategoryList.filter((sub) => !categorySelections.includes(sub))}
            placeholder=""
            disabled={false}
            className="mb-0"
          />
        ) : (
          <CustomDropdown
            name="categoryItem"
            options={toOptions(subcategoryList)}
            value={getSelectedOption(categoryItem, toOptions(subcategoryList))}
            onChange={(option) => {
              const selected = option as OptionType | null;
              setCategoryItem(selected?.value ? String(selected.value) : '');
              setCategorySelections([]);
            }}
            placeholder="Select"

          />
        )}
      </div>
    )}
  </div>

  {/* Column 3: Tag (same as budget page) */}
  <div className="col-md-3">
    {categoryType && (
      <div className="form-group">
        <label style={{ fontSize: 14, color: '#495057', marginBottom: 8, fontWeight: 600, display: 'block' }}>Tag</label>
        <CustomDropdown
          name="selectedTag"
          options={[
            'Laboratory','Association','Skilling','Research','Outreach',
            'Office','Academics','Essentials','Events','Innovation','Start-up','Entrepreneurship'
          ].map(t => ({ value: t, label: t }))}
          value={selectedTag ? { value: selectedTag, label: selectedTag } : null}
          onChange={(option) => {
            const selected = option as OptionType | null;
            setSelectedTag(selected?.value ? String(selected.value) : '');
          }}
          placeholder="Select Tag"
          
        />
      </div>
    )}
  </div>

</div>




                </div>
              </div>
            </div>

            <div className="form-group">
              <label style={{ fontSize: '14px', color: '#495057', marginBottom: '8px', fontWeight: '600', display: 'block' }}>Description</label>
              <textarea
                value={description}
                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
                style={{
                  borderRadius: '12px',
                  border: '1px solid #e0e0e0',
                  padding: '10px 15px',
                  fontSize: '0.95rem',
                  width: '100%',
                  fontFamily: 'inherit',
                  backgroundColor: '#fcfdff',
                  transition: 'all 0.3s ease',
                  resize: 'vertical',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = '#0069ab';
                  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#e0e0e0';
                  e.currentTarget.style.boxShadow = 'none';
                }}
                rows={3}
                placeholder="Enter short description"
              />
            </div>
          </div>


          {activeTab === 'Advance' && (
            <div style={{
              backgroundColor: '#fff',
              padding: '30px',
              borderRadius: '20px',
              marginBottom: '20px',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
            }}>
              <h6 style={{ fontWeight: 600, color: '#0a2540', marginBottom: '24px' }}>Advance</h6>
            <div style={{ overflowX: 'visible' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                backgroundColor: '#fff',
                border: '1px solid #e0e0e0',
                tableLayout: 'fixed'
              }}>
                <thead>
                  <tr style={{ backgroundColor: '#f0f6ff' }}>
                    <th style={{ width: '5%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>S.No</th>
                    <th style={{ width: '22%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Budget Head</th>
                    <th style={{ width: '22%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Sub Head</th>
                    <th style={{ width: '12%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Budget</th>
                    <th style={{ width: '12%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Pre Advance</th>
                    <th style={{ width: '12%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Advance</th>
                    <th style={{ width: '15%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {advanceRows.map((row, idx) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid #e0e0e0' }}>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', textAlign: 'center', verticalAlign: 'middle', color: '#495057' }}>{idx + 1}</td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <CustomDropdown
                          options={PRIMARY_HEAD_OPTIONS}
                          value={getSelectedOption(row.budgetHead, PRIMARY_HEAD_OPTIONS)}
                          onChange={(option) => {
                            const val = String((option as OptionType)?.value || '');
                            const updated = advanceRows.map(r => r.id === row.id ? { ...r, budgetHead: val, subHead: '' } : r);
                            setAdvanceRows(updated);
                          }}
                          placeholder="Select Head"
                          
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <CustomDropdown
                          options={toOptions(SUB_HEAD_BY_BUDGET_HEAD[row.budgetHead] || [])}
                          value={getSelectedOption(row.subHead, toOptions(SUB_HEAD_BY_BUDGET_HEAD[row.budgetHead] || []))}
                          onChange={(option) => {
                            const val = String((option as OptionType)?.value || '');
                            const updated = advanceRows.map(r => r.id === row.id ? { ...r, subHead: val } : r);
                            setAdvanceRows(updated);
                          }}
                          placeholder=""
                          isDisabled={!row.budgetHead}
                          
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <input
                          type="text"
                          placeholder="<Fetch>"
                          readOnly
                          style={{
                            border: '1px solid #e0e0e0',
                            borderRadius: '12px',
                            padding: '10px 15px',
                            fontSize: '0.95rem',
                            width: '100%',
                            height: '45px',
                            boxSizing: 'border-box',
                            fontFamily: 'inherit',
                            backgroundColor: '#f8f9fa',
                            color: '#6c757d',
                            textAlign: 'center',
                            outline: 'none',
                            cursor: 'not-allowed'
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <input
                          type="text"
                          placeholder="₹ 0"
                          value={row.preAdvance}
                          onChange={(e) => {
                            const updated = advanceRows.map(r => r.id === row.id ? { ...r, preAdvance: e.target.value } : r);
                            setAdvanceRows(updated);
                          }}
                          style={{
                            border: '1px solid #e0e0e0',
                            borderRadius: '12px',
                            padding: '10px 15px',
                            fontSize: '0.95rem',
                            width: '100%',
                            height: '45px',
                            boxSizing: 'border-box',
                            fontFamily: 'inherit',
                            backgroundColor: '#fcfdff',
                            color: '#000',
                            outline: 'none',
                            textAlign: 'center'
                          }}
                          onFocus={(e) => {
                            e.currentTarget.style.borderColor = '#0069ab';
                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                          }}
                          onBlur={(e) => {
                            e.currentTarget.style.borderColor = '#e0e0e0';
                            e.currentTarget.style.boxShadow = 'none';
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <input
                          type="text"
                          placeholder="₹ 0"
                          value={row.advance}
                          onChange={(e) => {
                            const updated = advanceRows.map(r => r.id === row.id ? { ...r, advance: e.target.value } : r);
                            setAdvanceRows(updated);
                          }}
                          style={{
                            border: '1px solid #e0e0e0',
                            borderRadius: '12px',
                            padding: '10px 15px',
                            fontSize: '0.95rem',
                            width: '100%',
                            height: '45px',
                            boxSizing: 'border-box',
                            fontFamily: 'inherit',
                            backgroundColor: '#fcfdff',
                            color: '#000',
                            outline: 'none',
                            textAlign: 'center'
                          }}
                          onFocus={(e) => {
                            e.currentTarget.style.borderColor = '#0069ab';
                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                          }}
                          onBlur={(e) => {
                            e.currentTarget.style.borderColor = '#e0e0e0';
                            e.currentTarget.style.boxShadow = 'none';
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', textAlign: 'center', verticalAlign: 'middle' }}>
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                          {advanceRows.length > 1 && (
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                removeAdvanceRow(row.id);
                              }}
                              style={deleteIconBtn}
                              title="Delete Row"
                              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#ffd6d6')}
                              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#fff5f5')}
                            >
                              <X size={20} />
                            </button>
                          )}
                          {idx === advanceRows.length - 1 && (() => {
                            const isFilled = row.budgetHead && row.subHead && row.preAdvance !== '' && row.advance !== '';
                            return (
                              <button
                                onClick={(e) => {
                                  e.preventDefault();
                                  addAdvanceRow();
                                }}
                                disabled={!isFilled}
                                style={{
                                  ...iconBtn,
                                  opacity: isFilled ? 1 : 0.5,
                                  cursor: isFilled ? 'pointer' : 'not-allowed'
                                }}
                                title="Add Row"
                                onMouseEnter={(e) => {
                                  if (isFilled) e.currentTarget.style.backgroundColor = '#e0efff';
                                }}
                                onMouseLeave={(e) => {
                                  if (isFilled) e.currentTarget.style.backgroundColor = '#f0f7ff';
                                }}
                              >
                                <Plus size={16} />
                              </button>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ backgroundColor: '#f0f6ff' }}>
                    <td colSpan={5} style={{ padding: '12px', border: '1px solid #e0e0e0', textAlign: 'right', paddingRight: '15px', fontWeight: '600', color: '#0069ab' }}>
                      Total Advance
                    </td>
                    <td style={{ padding: '12px', border: '1px solid #e0e0e0', fontWeight: '600', color: '#0069ab', textAlign: 'center' }}>
                      ₹ 0.00
                    </td>
                    <td style={{ border: '1px solid #e0e0e0' }}></td>
                  </tr>
                </tfoot>
              </table>

              <div
                style={{
                  marginTop: "10px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  backgroundColor: "#f0f6ff",
                  border: "1px solid #cfe2ff",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "0.9rem",
                  color: "#0b3d75",
                  textAlign: "center",
                  width: "100%",
                }}
              >
                <span style={{ fontWeight: 600 }}>Rupees (in words):</span>
                <span style={{ fontWeight: 600 }}>Zero Rupees Only</span>
              </div>
            </div>
          </div>
          )}

          {activeTab === 'Settlement' && (
            <div style={{
              backgroundColor: '#fff',
              padding: '30px',
              borderRadius: '20px',
              marginBottom: '20px',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
            }}>
              <h6 style={{ fontWeight: 600, color: '#0a2540', marginBottom: '24px' }}>Settlement</h6>
            <div style={{ overflowX: 'visible' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                backgroundColor: '#fff',
                border: '1px solid #e0e0e0',
                tableLayout: 'fixed'
              }}>
                <thead>
                  <tr style={{ backgroundColor: '#f0f6ff' }}>
                    <th style={{ width: '8%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>S.No</th>
                    <th style={{ width: '25%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Budget Head</th>
                    <th style={{ width: '25%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Sub Head</th>
                    <th style={{ width: '14%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Budget</th>
                    <th style={{ width: '13%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Settlement</th>
                    <th style={{ width: '15%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {settlementRows.map((row, idx) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid #e0e0e0' }}>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', textAlign: 'center', verticalAlign: 'middle', color: '#495057' }}>{idx + 1}</td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <CustomDropdown
                          options={PRIMARY_HEAD_OPTIONS}
                          value={getSelectedOption(row.budgetHead, PRIMARY_HEAD_OPTIONS)}
                          onChange={(option) => {
                            const val = String((option as OptionType)?.value || '');
                            const updated = settlementRows.map(r => r.id === row.id ? { ...r, budgetHead: val, subHead: '' } : r);
                            setSettlementRows(updated);
                          }}
                          placeholder="Select Head"
                          
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <CustomDropdown
                          options={toOptions(SUB_HEAD_BY_BUDGET_HEAD[row.budgetHead] || [])}
                          value={getSelectedOption(row.subHead, toOptions(SUB_HEAD_BY_BUDGET_HEAD[row.budgetHead] || []))}
                          onChange={(option) => {
                            const val = String((option as OptionType)?.value || '');
                            const updated = settlementRows.map(r => r.id === row.id ? { ...r, subHead: val } : r);
                            setSettlementRows(updated);
                          }}
                          placeholder=""
                          isDisabled={!row.budgetHead}
                          
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <input
                          type="text"
                          placeholder="<Fetch>"
                          readOnly
                          style={{
                            border: '1px solid #e0e0e0',
                            borderRadius: '12px',
                            padding: '10px 15px',
                            fontSize: '0.95rem',
                            width: '100%',
                            height: '45px',
                            boxSizing: 'border-box',
                            fontFamily: 'inherit',
                            backgroundColor: '#f8f9fa',
                            color: '#6c757d',
                            textAlign: 'center',
                            outline: 'none',
                            cursor: 'not-allowed'
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <input
                          type="text"
                          placeholder="₹ 0"
                          value={row.settlement}
                          onChange={(e) => {
                            const updated = settlementRows.map(r => r.id === row.id ? { ...r, settlement: e.target.value } : r);
                            setSettlementRows(updated);
                          }}
                          style={{
                            border: '1px solid #e0e0e0',
                            borderRadius: '12px',
                            padding: '10px 15px',
                            fontSize: '0.95rem',
                            width: '100%',
                            height: '45px',
                            boxSizing: 'border-box',
                            fontFamily: 'inherit',
                            backgroundColor: '#fcfdff',
                            color: '#000',
                            outline: 'none',
                            textAlign: 'center'
                          }}
                          onFocus={(e) => {
                            e.currentTarget.style.borderColor = '#0069ab';
                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                          }}
                          onBlur={(e) => {
                            e.currentTarget.style.borderColor = '#e0e0e0';
                            e.currentTarget.style.boxShadow = 'none';
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', textAlign: 'center', verticalAlign: 'middle' }}>
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                          {settlementRows.length > 1 && (
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                removeSettlementRow(row.id);
                              }}
                              style={deleteIconBtn}
                              title="Delete Row"
                              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#ffd6d6')}
                              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#fff5f5')}
                            >
                              <X size={20} />
                            </button>
                          )}
                          {idx === settlementRows.length - 1 && (() => {
                            const isFilled = row.budgetHead && row.subHead && row.settlement !== '';
                            return (
                              <button
                                onClick={(e) => {
                                  e.preventDefault();
                                  addSettlementRow();
                                }}
                                disabled={!isFilled}
                                style={{
                                  ...iconBtn,
                                  opacity: isFilled ? 1 : 0.5,
                                  cursor: isFilled ? 'pointer' : 'not-allowed'
                                }}
                                title="Add Row"
                                onMouseEnter={(e) => {
                                  if (isFilled) e.currentTarget.style.backgroundColor = '#e0efff';
                                }}
                                onMouseLeave={(e) => {
                                  if (isFilled) e.currentTarget.style.backgroundColor = '#f0f7ff';
                                }}
                              >
                                <Plus size={16} />
                              </button>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ backgroundColor: '#f0f6ff' }}>
                    <td colSpan={4} style={{ padding: '12px', border: '1px solid #e0e0e0', textAlign: 'right', paddingRight: '15px', fontWeight: '600', color: '#0069ab' }}>
                      Total Settlement
                    </td>
                    <td style={{ padding: '12px', border: '1px solid #e0e0e0', fontWeight: '600', color: '#0069ab', textAlign: 'center' }}>
                      ₹ 0.00
                    </td>
                    <td style={{ border: '1px solid #e0e0e0' }}></td>
                  </tr>
                </tfoot>
              </table>

              <div
                style={{
                  marginTop: "10px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  backgroundColor: "#f0f6ff",
                  border: "1px solid #cfe2ff",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "0.9rem",
                  color: "#0b3d75",
                  textAlign: "center",
                  width: "100%",
                }}
              >
                <span style={{ fontWeight: 600 }}>Rupees (in words):</span>
                <span style={{ fontWeight: 600 }}>Zero Rupees Only</span>
              </div>
            </div>
          </div>
          )}

          {activeTab === 'Expenditure' && (
            <div style={{
              backgroundColor: '#fff',
              padding: '30px',
              borderRadius: '20px',
              marginBottom: '20px',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
            }}>
              <h6 style={{ fontWeight: 600, color: '#0a2540', marginBottom: '24px' }}>Expenditure</h6>
            <div style={{ overflowX: 'visible' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                backgroundColor: '#fff',
                border: '1px solid #e0e0e0',
                tableLayout: 'fixed'
              }}>
                <thead>
                  <tr style={{ backgroundColor: '#f0f6ff' }}>
                    <th style={{ width: '6%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>S.No</th>
                    <th style={{ width: '21%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Budget Head</th>
                    <th style={{ width: '21%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Sub Head</th>
                    <th style={{ width: '12%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Budget</th>
                    <th style={{ width: '25%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }} colSpan={2}>Expenditure</th>
                    <th style={{ width: '15%', padding: '12px', border: '1px solid #e0e0e0', color: '#0069ab', fontWeight: '600', textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {expenditureSubRows.map((row, idx) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid #e0e0e0' }}>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', textAlign: 'center', verticalAlign: 'middle', color: '#495057' }}>{idx + 1}</td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <CustomDropdown
                          options={PRIMARY_HEAD_OPTIONS}
                          value={getSelectedOption(row.budgetHead, PRIMARY_HEAD_OPTIONS)}
                          onChange={(option) => {
                            const val = String((option as OptionType)?.value || '');
                            const updated = expenditureSubRows.map(r => r.id === row.id ? { ...r, budgetHead: val, subHead: '' } : r);
                            setExpenditureSubRows(updated);
                          }}
                          placeholder="Select Head"
                          
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <CustomDropdown
                          options={toOptions(SUB_HEAD_BY_BUDGET_HEAD[row.budgetHead] || [])}
                          value={getSelectedOption(row.subHead, toOptions(SUB_HEAD_BY_BUDGET_HEAD[row.budgetHead] || []))}
                          onChange={(option) => {
                            const val = String((option as OptionType)?.value || '');
                            const updated = expenditureSubRows.map(r => r.id === row.id ? { ...r, subHead: val } : r);
                            setExpenditureSubRows(updated);
                          }}
                          placeholder=""
                          isDisabled={!row.budgetHead}
                          
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', verticalAlign: 'middle', textAlign: 'center' }}>
                        <input
                          type="text"
                          placeholder="<Fetch>"
                          readOnly
                          style={{
                            border: '1px solid #e0e0e0',
                            borderRadius: '12px',
                            padding: '10px 15px',
                            fontSize: '0.95rem',
                            width: '100%',
                            height: '45px',
                            boxSizing: 'border-box',
                            fontFamily: 'inherit',
                            backgroundColor: '#f8f9fa',
                            color: '#6c757d',
                            textAlign: 'center',
                            outline: 'none',
                            cursor: 'not-allowed'
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', width: '12.5%', verticalAlign: 'middle', textAlign: 'center' }}>
                        <input
                          type="text"
                          placeholder="₹ 0"
                          value={row.expenditure}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!/^[0-9+.]*$/.test(val)) return;
                            const sum = calculateSum(val);
                            const updated = expenditureSubRows.map(r => r.id === row.id ? { ...r, expenditure: val, autoSum: sum } : r);
                            setExpenditureSubRows(updated);
                          }}
                          style={{
                            border: '1px solid #e0e0e0',
                            borderRadius: '12px',
                            padding: '10px 15px',
                            fontSize: '0.95rem',
                            width: '100%',
                            height: '45px',
                            boxSizing: 'border-box',
                            fontFamily: 'inherit',
                            backgroundColor: '#fcfdff',
                            color: '#000',
                            outline: 'none',
                            textAlign: 'center'
                          }}
                          onFocus={(e) => {
                            e.currentTarget.style.borderColor = '#0069ab';
                            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 105, 171, 0.15)';
                          }}
                          onBlur={(e) => {
                            e.currentTarget.style.borderColor = '#e0e0e0';
                            e.currentTarget.style.boxShadow = 'none';
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', width: '12.5%', verticalAlign: 'middle', textAlign: 'center' }}>
                        <input
                          type="text"
                          placeholder="<Auto Sum>"
                          readOnly
                          value={row.autoSum ? `₹ ${row.autoSum}` : ''}
                          style={{
                            border: '1px solid #e0e0e0',
                            borderRadius: '12px',
                            padding: '10px 15px',
                            fontSize: '0.95rem',
                            width: '100%',
                            height: '45px',
                            boxSizing: 'border-box',
                            fontFamily: 'inherit',
                            backgroundColor: '#f8f9fa',
                            color: '#6c757d',
                            textAlign: 'center',
                            outline: 'none',
                            cursor: 'not-allowed'
                          }}
                        />
                      </td>
                      <td style={{ padding: '12px', border: '1px solid #e0e0e0', textAlign: 'center', verticalAlign: 'middle' }}>
                        <div className="payee-row-actions">
                          {expenditureSubRows.length > 1 && (
                            <button
                              className="payee-row-btn payee-row-btn-delete"
                              onClick={(e) => {
                                e.preventDefault();
                                removeExpenditureRow(row.id);
                              }}
                              title="Delete Row"
                            >
                              <X size={20} />
                            </button>
                          )}
                          <button
                            className="payee-row-btn"
                            disabled={!row.budgetHead || !row.subHead || !row.expenditure}
                            onClick={(e) => {
                              e.preventDefault();
                              addExpenditureRow();
                            }}
                            title={(!row.budgetHead || !row.subHead || !row.expenditure) ? "Please fill all fields to add a new row" : "Add Row"}
                            style={{
                              opacity: (!row.budgetHead || !row.subHead || !row.expenditure) ? 0.5 : 1,
                              cursor: (!row.budgetHead || !row.subHead || !row.expenditure) ? 'not-allowed' : 'pointer',
                              backgroundColor: '#eaf2ff',
                              color: '#0069ab'
                            }}
                          >
                            <Plus size={20} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ backgroundColor: '#f0f6ff' }}>
                    <td colSpan={4} style={{ padding: '12px', border: '1px solid #e0e0e0', textAlign: 'right', paddingRight: '15px', fontWeight: '600', color: '#0069ab' }}>
                      Total Expenditure
                    </td>
                    <td colSpan={2} style={{ padding: '12px', border: '1px solid #e0e0e0', fontWeight: '600', color: '#0069ab', textAlign: 'center' }}>
                      ₹ {expenditureSubRows.reduce((sum, r) => sum + (parseFloat(r.autoSum) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td style={{ border: '1px solid #e0e0e0' }}></td>
                  </tr>
                </tfoot>
              </table>

              <div
                style={{
                  marginTop: "10px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  backgroundColor: "#f0f6ff",
                  border: "1px solid #cfe2ff",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "0.9rem",
                  color: "#0b3d75",
                  textAlign: "center",
                  width: "100%",
                }}
              >
                <span style={{ fontWeight: 600 }}>Rupees (in words):</span>
                <span style={{ fontWeight: 600 }}>{numberToIndianWords(expenditureSubRows.reduce((sum, r) => sum + (parseFloat(r.autoSum) || 0), 0))}</span>
              </div>
            </div>
          </div>
          )}

          {/* Payee Details Section */}
          <div style={{ marginTop: '20px' }}>
            {renderPayeeDetails()}
          </div>

          {/* Payment Status Section - Separate Card */}
          {!showBulkNEFT && (
            <div className="payee-details-card" style={{ marginTop: '20px' }}>
              <div className="payee-details-header">
                <h5 className="payee-details-title">Payment Status</h5>
              </div>
              <div className="payee-status-card-fields" style={{ padding: '20px' }}>
                <CustomDropdown
                  options={toOptions(PAYMENT_STATUS_OPTIONS)}
                  value={getSelectedOption(paymentDetails.status, toOptions(PAYMENT_STATUS_OPTIONS))}
                  onChange={(opt) => setPaymentDetails({ ...paymentDetails, status: String((opt as OptionType)?.value || '') })}
                  placeholder="<<Dropdown>>"
                  
                />
                <input
                  type="date"
                  className="payee-field"
                  value={paymentDetails.date}
                  onChange={(e) => setPaymentDetails({ ...paymentDetails, date: e.target.value })}
                />
              </div>
            </div>
          )}

          {/* Submit Button Section */}
          <div className="expenditure-submit-buttons">
            <button
              className="btn-submit"
              onClick={(e) => { e.preventDefault(); handleSubmit(); }}
            >
              Submit
            </button>
          </div>

          <AddPayeeModal
            show={showAddPayeeModal}
            onClose={() => setShowAddPayeeModal(false)}
            onAddPayee={handleAddPayee}
            showAlert={showAlert}
          />
        </div>
      )}
      {showPreview && (
        <div ref={componentRef} style={{
          position: 'relative',
          backgroundColor: '#fff',
          padding: '22px 18px',
          width: '210mm',
          boxSizing: 'border-box',
          margin: '0 auto',
        }}>

          <table
            style={{

              marginBottom: "14px",
              tableLayout: "fixed",
              width: '94%', margin: '0 auto 14px auto', borderCollapse: 'collapse'
            }}
          >
            <tr>
              {/* Logo box */}
              <td
                style={{
                  width: "16%",
                  border: "1px solid #000",
                  textAlign: "center",
                  verticalAlign: "middle",
                  padding: "10px 6px",
                }}
              >
                <img
                  src={KSRCTLogo}
                  alt="Logo"
                  style={{ width: "75px", height: "75px", objectFit: "contain" }}
                />
              </td>

              {/* College text box */}
              <td
                style={{
                  width: "68%",
                  border: "1px solid #000",
                  textAlign: "center",
                  verticalAlign: "middle",
                  padding: "8px 10px",
                }}
              >
                <div
                  style={{
                    fontSize: "19px",
                    fontWeight: "bold",
                    color: "#000",
                    lineHeight: "1.05",
                    marginBottom: "4px",
                  }}
                >
                  K.S.RANGASAMY COLLEGE OF TECHNOLOGY
                </div>
                <div style={{ fontSize: "14px", color: "#000", marginBottom: "4px" }}>
                  (Autonomous)
                </div>
                <div style={{ fontSize: "16px", color: "#000", lineHeight: "1.2" }}>
                  Tiruchengode – 637 215, Namakkal Dt. Tamil Nadu
                </div>
              </td>

              {/* FINANCE box */}
              <td
                style={{
                  width: "16%",
                  border: "1px solid #000",
                  textAlign: "center",
                  verticalAlign: "middle",
                  padding: "10px 6px",
                }}
              >
                <div style={{ fontSize: "16px", fontWeight: "bold", color: "#000" }}>
                  EXPENDITURE
                </div>
              </td>
            </tr>
          </table>
          <h2
            style={{
              textAlign: 'center',
              margin: '0 0 18px 0',
              fontSize: '18px',
              fontWeight: 'bold',
              textTransform: 'uppercase',
              letterSpacing: '0.4px',
              color: '#000000'
            }}
          >
            APPLICATION FOR EXPENDITURE APPROVAL
          </h2>


          <table style={{
            marginBottom: "14px",
            tableLayout: "fixed",
            width: '98%',
            borderCollapse: 'collapse',
            marginLeft: '24px'
          }}>

            <tr>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', width: '20%', fontSize: '14px', color: '#000000ff' }}><strong>Name</strong></td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', width: '35%', fontSize: '14px', color: '#000000ff' }}>{applicantName || '\u00A0'}</td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', width: '15%', fontSize: '14px', color: '#000000ff' }}><strong>Date</strong></td>
              <td
                style={{
                  padding: '4.5px 5.5px',
                  border: '1px solid #000000ff',
                  width: '25%',
                  fontSize: '14px',
                  color: '#000000ff',
                }}
              >
                {date ? formatDMY(date) : '\u00A0'}
              </td>

            </tr>
            <tr>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }}><strong>Department</strong></td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }}>{department || '\u00A0'}</td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }}><strong>Designation</strong></td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff', width: '15%' }}>{designation || '\u00A0'}</td>

            </tr>
            <tr>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }}><strong>Email</strong></td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }}>{email || '\u00A0'}</td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }}><strong>Mobile</strong></td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }}>{mobile || '\u00A0'}</td>
            </tr>

            <tr>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', width: '25%', fontSize: '14px', color: '#000000ff' }} colSpan={1}><strong>Beneficiary</strong></td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }} colSpan={3}>
                {categoryType || '\u00A0'}
                {hasSubcategories && categoryItem && ` - ${categoryItem}`}
              </td>
            </tr>
            <tr>
              <td style={{
                padding: '4.5px 5.5px',
                border: '1px solid #000000ff',
                width: '25%',
                fontSize: '14px', color: '#000000ff'
              }} colSpan={1}>
                <strong>Description</strong>
              </td>
              <td style={{
                padding: '4.5px 5.5px',
                border: '1px solid #000000ff',
                fontSize: '14px', color: '#000000ff',
                wordWrap: 'break-word',
                overflowWrap: 'break-word',
                wordBreak: 'break-word',
                hyphens: 'auto'
              }} colSpan={3}>
                {description || '\u00A0'}
              </td>
            </tr>

            <tr>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', width: '30%', fontSize: '14px', color: '#000000ff' }} colSpan={1}><strong>Head of Accounts</strong></td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }} colSpan={3}>
                {primaryHead || '\u00A0'}
                {extraDropdownVisible && eventSubHead && ` - ${eventSubHead}`}
              </td>

            </tr>
            <tr>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff', width: '1%' }} colSpan={1}><strong>Proposed in Budget</strong></td>
              <td style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff' }} colSpan={3}>
                {isBudgetProposed === 'Yes' ? `Yes | Amount: ₹ ${amountProposed || '0.00'} | Balance: ₹ ${balanceAmount || '0.00'}` : 'Not Proposed'}
              </td>
            </tr>

            <tr>
              <td
                colSpan={4}
                style={{ padding: '8px 6px', border: '1px solid #000000ff', verticalAlign: 'top', color: '#000000ff' }}
              >
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', marginTop: '4px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f8f8f8' }}>
                      <th style={{ padding: '3px 4px', border: '1px solid #000000ff', fontSize: '14px', fontWeight: 'bold', color: '#000000ff', textAlign: 'center' }}>S.No</th>
                      <th style={{ padding: '3px 4px', border: '1px solid #000000ff', fontSize: '14px', fontWeight: 'bold', color: '#000000ff', textAlign: 'center' }}>Budget Head</th>
                      <th style={{ padding: '3px 4px', border: '1px solid #000000ff', fontSize: '14px', fontWeight: 'bold', color: '#000000ff', textAlign: 'center' }}>Sub Head</th>
                      <th style={{ padding: '3px 4px', border: '1px solid #000000ff', fontSize: '14px', fontWeight: 'bold', color: '#000000ff', textAlign: 'center' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {budgetRows.map((row, index) => (
                      <tr key={index}>
                        <td style={{ padding: '2.5px 4px', border: '1px solid #000000ff', fontSize: '14px', width: '5%', textAlign: 'center', color: '#000000ff' }}>{index + 1}</td>
                        <td style={{ padding: '2.5px 4px', border: '1px solid #000000ff', fontSize: '14px', width: '35%', color: '#000000ff', textAlign: 'left' }}>{row.category || '\u00A0'}</td>
                        <td style={{ padding: '2.5px 4px', border: '1px solid #000000ff', fontSize: '14px', color: '#000000ff', textAlign: 'left' }}>{row.head || '\u00A0'}</td>
                        <td style={{ padding: '2.5px 4px', border: '1px solid #000000ff', fontSize: '14px', width: '15%', textAlign: 'right', color: '#000000ff' }}>₹ {Number(row.amount || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                    <tr style={{ backgroundColor: 'white', fontWeight: 'bold' }}>
                      <td colSpan={3} style={{ padding: '3px 4px', border: '1px solid #000000ff', fontSize: '14px', textAlign: 'right', fontWeight: 'bold', color: '#000000ff' }}>Total Budget:</td>
                      <td style={{ padding: '3px 4px', border: '1px solid #000000ff', fontSize: '14px', textAlign: 'right', color: '#000000ff' }}>₹ {totalBudget.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
            <tr>
              <td
                colSpan={4}
                style={{
                  padding: '6px 16px',
                  border: '1px solid #000000ff',
                  borderTop: '0',
                  color: '#000000ff',
                  textAlign: 'center',
                  fontSize: '15px',
                  letterSpacing: '0.5px',
                  backgroundColor: '#f8f9fa'
                }}
              >
                Rupees in Words:
                {numberToIndianWords(totalBudget)
                  .replace(/\b\w/g, l => l.toUpperCase())
                  .replace(/([A-Z])(?=[A-Z][a-z])/, '$1 ')
                  .replace(/[A-Z]{2,}/g, m => m.charAt(0) + m.slice(1).toLowerCase())
                }

              </td>
            </tr>

            <tr>
              <td
                colSpan={4}
                style={{ padding: '6px 8px', border: '1px solid #000000ff', color: '#000000ff' }}
              >
                {showIncomeSection ? (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8f8f8' }}>
                        <th style={{ padding: '3px 4px', border: '1px solid #000000ff', textAlign: 'center' }}>S.No</th>
                        <th style={{ padding: '3px 4px', border: '1px solid #000000ff', textAlign: 'center' }}>Income Source</th>
                        <th style={{ padding: '3px 4px', border: '1px solid #000000ff', textAlign: 'center' }}>Contribution</th>
                        <th style={{ padding: '3px 4px', border: '1px solid #000000ff', textAlign: 'center' }}>Amount</th>
                        <th style={{ padding: '3px 4px', border: '1px solid #000000ff', textAlign: 'center' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {incomeRows.map((row, index) => (
                        <React.Fragment key={row.id}>
                          <tr>
                            <td style={{ padding: '2.5px 4px', border: '1px solid #000000ff', textAlign: 'center' }}>{index + 1}</td>
                            <td style={{ padding: '2.5px 4px', border: '1px solid #000000ff' }}>{row.incomeSource || ''}</td>
                            <td style={{ padding: '2.5px 4px', border: '1px solid #000000ff', textAlign: 'center' }}>{row.contribution || ''}</td>
                            <td style={{ padding: '2.5px 4px', border: '1px solid #000000ff', textAlign: 'right' }}>{row.amount ? `Rs. ${row.amount}` : ''}</td>
                            <td style={{ padding: '2.5px 4px', border: '1px solid #000000ff', textAlign: 'center' }}>{row.status || ''}</td>
                          </tr>
                          <tr>
                            <td colSpan={2} style={{ padding: '2.5px 4px', border: '1px solid #000000ff', fontWeight: 'bold', backgroundColor: '#f8f8f8' }}>
                              Credit Account
                            </td>
                            <td colSpan={3} style={{ padding: '2.5px 4px', border: '1px solid #000000ff' }}>
                              {row.creditAccount || ''}
                            </td>
                          </tr>
                        </React.Fragment>
                      ))}
                    </tbody>

                  </table>
                ) : (
                  <div style={{ textAlign: 'center', fontSize: '14px' }}>Income: Not Applicable</div>
                )}
              </td>
            </tr>
            <tr>
              <td
                colSpan={4}
                style={{ padding: '6px 8px', border: '1px solid #000000ff', textAlign: 'center', fontSize: '14px', fontWeight: 'bold', color: "#333", backgroundColor: "#f8f9fa", }}
              >
                For Office use of Director- Finance and Purchase
              </td>
            </tr>
            <tr>
            </tr>
            <tr>
              <td
                rowSpan={3}
                style={{ padding: '4.5px 5.5px', border: '1px solid #000000ff', width: '25%', fontSize: '14px', color: '#000000ff' }}
              >
                <strong>Comments</strong>
              </td>
              <td
                rowSpan={3}
                colSpan={3}
                style={{
                  padding: '12px 16px',
                  border: '1px solid #000000ff',
                  fontSize: '14px',
                  verticalAlign: 'top',
                  color: '#000000ff',
                  wordWrap: 'break-word',
                  overflowWrap: 'break-word',
                  wordBreak: 'break-word',
                  hyphens: 'auto'
                }}
              >
                {directorComments || '\u00A0'}
              </td>
            </tr>
            <tr>
              <td style={{ padding: '0', border: 'none', height: '30px' }}></td>
            </tr>
            <tr>
              <td style={{ padding: '0', border: 'none', height: '10px' }}></td>
            </tr>
            <tr>
              <td
                style={{
                  padding: '4.5px 5.5px',
                  border: '1px solid #000000ff',
                  width: '25%',
                  fontSize: '14px',
                  verticalAlign: 'middle',
                  fontWeight: 'bold',
                  color: '#000000ff'
                }}
              >
                Status
              </td>
              <td
                colSpan={1}
                style={{
                  padding: '4.5px 5.5px',
                  border: '1px solid #333',
                  height: '32px',
                  backgroundColor: '#fff',
                  position: 'relative', color: '#000000ff'
                }}
              >
                <div style={{
                  position: 'absolute',
                  height: '1px',
                  backgroundColor: '#333',

                }}></div>
                <span style={{
                  backgroundColor: '#fff',
                  fontSize: '14px'
                  , color: '#000000ff'
                }}>
                  Recommended / Not Recommended
                </span>
              </td>
              <td
                colSpan={2}
                style={{
                  padding: '4.5px 5.5px',
                  border: '1px solid',
                  height: '32px',
                  backgroundColor: '#fff',
                  position: 'relative', color: '#000000ff'
                }}
              ></td>

            </tr>
            <tr>
              <td
                colSpan={4}
                style={{
                  padding: "6px 8px",
                  border: "1px solid #000000ff",
                  textAlign: "center",
                  fontSize: "14px",
                  fontWeight: "bold" as const,
                  color: "#333",
                  backgroundColor: "#f8f9fa",
                }}
              >
                Principal's Approval
              </td>
            </tr>
            <tr>
              <td
                rowSpan={3}
                style={{
                  padding: "4.5px 5.5px",
                  border: "1px solid #000000ff",
                  width: "25%",
                  fontSize: "14px",
                  color: "#000000ff",
                  backgroundColor: "#f8f9fa",
                }}
              >
                <strong>Comments</strong>
              </td>
              <td
                rowSpan={3}
                colSpan={3}
                style={{
                  padding: "12px 16px",
                  border: "1px solid #000000ff",
                  fontSize: "14px",
                  verticalAlign: "top" as const,
                  color: "#000000ff",
                }}
              >
                {principalComments || "\u00A0"}
              </td>
            </tr>
            <tr><td style={{ padding: "0", border: "none", height: "30px" }} /></tr>
            <tr><td style={{ padding: "0", border: "none", height: "10px" }} /></tr>

            <tr>
              <td
                style={{
                  padding: "4.5px 5.5px",
                  border: "1px solid #000000ff",
                  width: "25%",
                  fontSize: "14px",
                  verticalAlign: "middle" as const,
                  fontWeight: "bold" as const,
                  color: "#000000ff",
                }}
              >
                Status
              </td>
              <td
                colSpan={2}
                style={{
                  padding: "4.5px 5.5px",
                  border: "1px solid #333",
                  height: "32px",
                  backgroundColor: "#fff",
                  position: "relative" as const,
                  color: "#000000ff",
                }}
              >

                <span
                  style={{
                    backgroundColor: "#fff",
                    fontSize: "14px",
                    color: "#000000ff",
                    padding: "0 4px" as const,
                  }}
                >
                  {totalBudget > 10000 ? "Recommended / Not Recommended" : "Approved / Not Approved"}
                </span>
              </td>
              <td
                colSpan={1}
                style={{
                  padding: '4.5px 5.5px',
                  border: '1px solid',
                  height: '32px',
                  backgroundColor: '#fff',
                  position: 'relative'
                }}
              ></td>

            </tr>
            {totalBudget > 10000 && (
              <>
                <tr>
                  <td
                    style={{
                      padding: "4.5px 5.5px",
                      border: "1px solid #000000ff",
                      width: "25%",
                      fontSize: "14px",
                      verticalAlign: "middle" as const,
                      fontWeight: "bold" as const,
                      color: "#000000ff",
                    }}
                  >
                    Priority
                  </td>

                  <td
                    colSpan={2}
                    style={{
                      padding: "4.5px 5.5px",
                      border: "1px solid #333",
                      height: "32px",
                      backgroundColor: "#fff",
                      position: "relative" as const,
                      color: "#000000ff",
                    }}
                  >
                    <span style={{ backgroundColor: "#fff", fontSize: "14px", whiteSpace: "pre", color: "#000000ff" }}>
                      ☐ Routine     ☐ Urgent     ☐ Most Urgent
                    </span>
                  </td>
                  <td
                    colSpan={1}
                    style={{
                      padding: "4.5px 5.5px",
                      border: "1px solid",
                      height: "32px",
                      backgroundColor: "#fff",
                      position: "relative" as const,
                    }}
                  ></td>
                </tr>
                <tr>
                  <td
                    colSpan={4}
                    style={{
                      padding: "6px 8px",
                      border: "1px solid #000000ff",
                      textAlign: "center",
                      fontSize: "14px",
                      fontWeight: "bold" as const,
                      color: "#000000ff",
                    }}
                  >
                    Chairman's Approval
                  </td>
                </tr>
                <tr>
                  <td
                    rowSpan={3}
                    style={{
                      padding: "4.5px 5.5px",
                      border: "1px solid #000000ff",
                      width: "25%",
                      fontSize: "14px",
                      color: "#000000ff",
                    }}
                  >
                    <strong>Comments</strong>
                  </td>
                  <td
                    rowSpan={3}
                    colSpan={3}
                    style={{
                      padding: "12px 16px",
                      border: "1px solid #000000ff",
                      fontSize: "14px",
                      verticalAlign: "top" as const,
                      color: "#000000ff",
                    }}
                  >
                    {chairmanComments || "\u00A0"}
                  </td>
                </tr>
                <tr><td style={{ padding: "0", border: "none", height: "30px" }} /></tr>
                <tr><td style={{ padding: "0", border: "none", height: "10px" }} /></tr>
                <tr>
                  <td
                    style={{
                      padding: "4.5px 5.5px",
                      border: "1px solid #000000ff",
                      width: "25%",
                      fontSize: "14px",
                      verticalAlign: "middle" as const,
                      fontWeight: "bold" as const,
                      color: "#000000ff",
                    }}
                  >
                    Status
                  </td>
                  <td
                    colSpan={2}
                    style={{
                      padding: "4.5px 5.5px",
                      border: "1px solid #333",
                      height: "32px",
                      backgroundColor: "#fff",
                      position: "relative" as const,
                      color: "#000000ff",
                    }}
                  >
                    <span
                      style={{
                        backgroundColor: "#fff",
                        fontSize: "14px",
                        color: "#000000ff",
                        padding: "0 4px" as const,
                      }}
                    >
                      Approved / Not Approved
                    </span>
                  </td>
                  <td
                    colSpan={1}
                    style={{
                      padding: '4.5px 5.5px',
                      border: '1px solid',
                      height: '32px',
                      backgroundColor: '#fff',
                      position: 'relative'
                    }}
                  ></td>
                </tr>
              </>
            )}
          </table>
          <div style={{
            position: 'absolute',
            bottom: '2mm',
            right: '15mm',
            width: 'auto',
            textAlign: 'right',
            fontSize: '13px',
            color: '#000000',
            fontFamily: '"Times New Roman", serif',
            backgroundColor: '#fff',
            padding: '2px 8px',
            border: '1px solid #ddd',
            borderRadius: '4px',
            zIndex: 100,
          }}>
          </div>
        </div>
      )}

      <AlertModal
        show={alertConfig.show}
        onHide={closeAlert}
        message={alertConfig.message}
        type={alertConfig.type}
        title={alertConfig.title}
        showCancel={alertConfig.showCancel}
        confirmText={alertConfig.confirmText}
        onConfirm={alertConfig.onConfirm}
      />
    </div>
  );
};

export default ExpenditureApproval;