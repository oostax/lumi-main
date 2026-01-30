export type CompanyIndustry = 'BEAUTY' | 'MEDICINE' | 'FITNESS' | 'EDUCATION' | 'SERVICES' | 'GENERAL';

export interface IndustryConfig {
  id: CompanyIndustry;
  name: string;
  description: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  terminology: {
    service: string;
    services: string;
    specialist: string;
    specialists: string;
    appointment: string;
    appointments: string;
    client: string;
    clients: string;
    location: string;
    locations: string;
    // Добавляем падежи для правильной грамматики
    locationGenitive: string; // родительный: "клиники", "салона"
    locationAccusative: string; // винительный: "клинику", "салон"
    clientsGenitive: string; // родительный: "пациентов", "клиентов"
  };
  features: {
    showServices: boolean;
    showSpecialists: boolean;
    showReviews: boolean;
    showInventory: boolean;
    showPayments: boolean;
    showSchedule: boolean;
  };
}

const industryConfigs: Record<CompunknownIndustry, IndustryConfig> = {
  BEAUTY: {
    id: 'BEAUTY',
    name: 'Салон красоты',
    description: 'CRM для салонов красоты и спа-центров',
    colors: { primary: '#ec4899', secondary: '#f472b6', accent: '#fbcfe8' },
    terminology: {
      service: 'услуга',
      services: 'услуги',
      specialist: 'мастер',
      specialists: 'мастера',
      appointment: 'запись',
      appointments: 'записи',
      client: 'клиент',
      clients: 'клиенты',
      location: 'салон',
      locations: 'салоны',
      locationGenitive: 'салона',
      locationAccusative: 'салон',
      clientsGenitive: 'клиентов',
    },
    features: { showServices: true, showSpecialists: true, showReviews: true, showInventory: true, showPayments: true, showSchedule: true },
  },
  MEDICINE: {
    id: 'MEDICINE',
    name: 'Медицинская клиника',
    description: 'CRM для медицинских клиник',
    colors: { primary: '#0ea5e9', secondary: '#38bdf8', accent: '#bae6fd' },
    terminology: {
      service: 'процедура',
      services: 'процедуры',
      specialist: 'врач',
      specialists: 'врачи',
      appointment: 'приём',
      appointments: 'приёмы',
      client: 'пациент',
      clients: 'пациенты',
      location: 'клиника',
      locations: 'клиники',
      locationGenitive: 'клиники',
      locationAccusative: 'клинику',
      clientsGenitive: 'пациентов',
    },
    features: { showServices: true, showSpecialists: true, showReviews: true, showInventory: true, showPayments: true, showSchedule: true },
  },
  FITNESS: {
    id: 'FITNESS',
    name: 'Фитнес-клуб',
    description: 'CRM для фитнес-центров',
    colors: { primary: '#10b981', secondary: '#34d399', accent: '#a7f3d0' },
    terminology: {
      service: 'тренировка',
      services: 'тренировки',
      specialist: 'тренер',
      specialists: 'тренеры',
      appointment: 'сеанс',
      appointments: 'сеансы',
      client: 'член',
      clients: 'члены',
      location: 'клуб',
      locations: 'клубы',
      locationGenitive: 'клуба',
      locationAccusative: 'клуб',
      clientsGenitive: 'членов',
    },
    features: { showServices: true, showSpecialists: true, showReviews: true, showInventory: false, showPayments: true, showSchedule: true },
  },
  EDUCATION: {
    id: 'EDUCATION',
    name: 'Образование',
    description: 'CRM для школ и курсов',
    colors: { primary: '#f59e0b', secondary: '#fbbf24', accent: '#fde68a' },
    terminology: {
      service: 'курс',
      services: 'курсы',
      specialist: 'преподаватель',
      specialists: 'преподаватели',
      appointment: 'занятие',
      appointments: 'занятия',
      client: 'студент',
      clients: 'студенты',
      location: 'класс',
      locations: 'классы',
      locationGenitive: 'класса',
      locationAccusative: 'класс',
      clientsGenitive: 'студентов',
    },
    features: { showServices: true, showSpecialists: true, showReviews: true, showInventory: false, showPayments: true, showSchedule: true },
  },
  SERVICES: {
    id: 'SERVICES',
    name: 'Сервисная компания',
    description: 'CRM для услуг',
    colors: { primary: '#8b5cf6', secondary: '#a78bfa', accent: '#ddd6fe' },
    terminology: {
      service: 'услуга',
      services: 'услуги',
      specialist: 'специалист',
      specialists: 'специалисты',
      appointment: 'заказ',
      appointments: 'заказы',
      client: 'клиент',
      clients: 'клиенты',
      location: 'офис',
      locations: 'офисы',
      locationGenitive: 'офиса',
      locationAccusative: 'офис',
      clientsGenitive: 'клиентов',
    },
    features: { showServices: true, showSpecialists: true, showReviews: true, showInventory: true, showPayments: true, showSchedule: true },
  },
  GENERAL: {
    id: 'GENERAL',
    name: 'Универсальный',
    description: 'Универсальная CRM',
    colors: { primary: '#6366f1', secondary: '#818cf8', accent: '#c7d2fe' },
    terminology: {
      service: 'услуга',
      services: 'услуги',
      specialist: 'специалист',
      specialists: 'специалисты',
      appointment: 'бронь',
      appointments: 'брони',
      client: 'клиент',
      clients: 'клиенты',
      location: 'локация',
      locations: 'локации',
      locationGenitive: 'локации',
      locationAccusative: 'локацию',
      clientsGenitive: 'клиентов',
    },
    features: { showServices: true, showSpecialists: true, showReviews: true, showInventory: true, showPayments: true, showSchedule: true },
  },
};

export function getIndustryConfig(industry: CompanyIndustry | string): IndustryConfig {
  const key = (industry?.toUpperCase() || 'GENERAL') as CompanyIndustry;
  return industryConfigs[key] || industryConfigs.GENERAL;
}

export function getTerminology(industry: CompanyIndustry | string) {
  return getIndustryConfig(industry).terminology;
}

export function getIndustryColors(industry: CompanyIndustry | string) {
  return getIndustryConfig(industry).colors;
}
