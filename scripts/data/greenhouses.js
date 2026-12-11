/**
 * Static greenhouse dataset, UI tabs, roles, font scales, and device limits.
 */
export const data = [
  {
    id: 1,
    temp: 24.8,
    rh: 71,
    vpd: 0.91,
    sensors: [
      ['temp', 24.8, '°C', 1],
      ['temp', 24.3, '°C', 1],
      ['rh', 71, '%', 0],
      ['root', 44, '%', 0],
    ],
    devices: ['vent', 'side', 'curtain', 'thermal', 'fan', 'heating', 'aux'],
    zone: 'A',
  },
  {
    id: 2,
    temp: 26.1,
    rh: 78,
    vpd: 0.74,
    sensors: [
      ['temp', 26.1, '°C', 1],
      ['rh', 78, '%', 0],
    ],
    devices: ['vent', 'side'],
    zone: 'B',
  },
  {
    id: 3,
    temp: 23.6,
    rh: 68,
    vpd: 0.93,
    sensors: [
      ['temp', 23.6, '°C', 1],
      ['rh', 68, '%', 0],
      ['root', null, '%', 0],
    ],
    devices: ['vent'],
    zone: null,
  },
];

export const fontLevels = [
  { label: 'fontSmallest', percent: 90 },
  { label: 'fontSmall', percent: 95 },
  { label: 'fontMedium', percent: 100 },
  { label: 'fontLarge', percent: 115 },
  { label: 'fontLargest', percent: 130 },
];

export const fertTabs = [
  'overview',
  'recipes',
  'production',
  'hardware',
  'zones',
  'operation',
  'queue',
  'delivery',
  'maintenance',
  'history',
];

export const systemTabs = [
  'display',
  'operating',
  'systemConfig',
  'users',
  'systemStatus',
  'connection',
  'changes',
];

export const eventTabs = ['overviewHome', 'alarmActive', 'alarmHistory', 'eventHistory'];
export const environmentTabs = [
  'overviewHome',
  'climateDetail',
  'air',
  'weatherDetail',
  'diagnosis',
  'climateHistory',
];
export const aiTabs = ['overviewHome', 'approvals', 'execution', 'aiHistory'];
export const scoreTabs = ['overviewHome', 'indicators', 'criteria', 'timeline'];

export const demoRoles = ['owner', 'installer', 'hq', 'readonly'];
export const accessStates = ['available', 'occupied', 'offline', 'expired'];

export const metricUnits = { temp: '°C', rh: '%', vpd: 'kPa' };
export const deviceProfile = { side: ['mode', 'stopped'], curtain: ['mode', 'estimated'] };
export const deviceTypes = {
  side: 'position',
  curtain: 'position',
  thermal: 'position',
  fan: 'duration',
  heating: 'temp',
  aux: 'duration',
};
export const deviceLimits = {
  position: [0, 100, '%'],
  duration: [1, 3600, 's'],
  temp: [0, 45, '°C'],
};

export const defaultPolicy = (zone) => ({
  zone,
  method: 'byVolume',
  quantity: 40,
  time: '10:00',
});

export const makeRules = () =>
  Array.from({ length: 6 }, (_, i) => ({
    basis: i === 1 ? 'sunrise' : i === 4 ? 'sunset' : 'fixed',
    time: ['00:00', '06:30', '09:00', '13:00', '17:30', '21:00'][i],
    offset: 0,
    min: 0,
    max: i > 0 && i < 5 ? 60 : 20,
  }));
