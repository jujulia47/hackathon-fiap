// The catalog of ready tasks, by the child's mode. Only data here: titles and steps are in
// messages/pt-BR.ts (taskCatalog.items), under the same key. Skills go by the keys of the default
// skills (DEFAULT_SKILLS in the core); a test checks each key exists and fits the item's modes.
import type { ChildMode, TaskCategory } from '@hackathon/core';
import type { TaskIconKey } from '@/features/tasks/lib/task-icon';
import { messages } from '@/messages/pt-BR';

export type CatalogKey = keyof typeof messages.taskCatalog.items;

export interface CatalogItem {
  key: CatalogKey;
  icon: TaskIconKey;
  category: TaskCategory;
  /** Key of a default skill. */
  primarySkill: string;
  /** Key of a default skill, other than the primary. */
  secondarySkill?: string;
  crystals: number;
  needsConfirmation: boolean;
  modes: readonly ChildMode[];
  /** "HH:mm". */
  timeOfDay: string;
}

const CHILD = ['child'] as const;
const TEEN = ['teen'] as const;

export const CATALOG_ITEMS: readonly CatalogItem[] = [
  // Child: Cuidado comigo
  { key: 'brushTeeth', icon: 'tooth', category: 'self_care', primarySkill: 'self_care', crystals: 5, needsConfirmation: false, modes: CHILD, timeOfDay: '20:00' },
  { key: 'takeShower', icon: 'shower', category: 'self_care', primarySkill: 'self_care', crystals: 10, needsConfirmation: false, modes: CHILD, timeOfDay: '19:00' },
  { key: 'getDressed', icon: 'shirt', category: 'self_care', primarySkill: 'self_care', crystals: 5, needsConfirmation: false, modes: CHILD, timeOfDay: '07:00' },
  // Child: Organização
  { key: 'packBackpack', icon: 'backpack', category: 'school', primarySkill: 'organization', secondarySkill: 'school', crystals: 10, needsConfirmation: true, modes: CHILD, timeOfDay: '20:00' },
  { key: 'putAwayToys', icon: 'ball', category: 'home', primarySkill: 'organization', crystals: 10, needsConfirmation: false, modes: CHILD, timeOfDay: '18:30' },
  { key: 'makeBed', icon: 'bed', category: 'home', primarySkill: 'organization', crystals: 5, needsConfirmation: false, modes: CHILD, timeOfDay: '07:30' },
  // Child: Casa e família
  { key: 'setTable', icon: 'plate', category: 'family', primarySkill: 'home', crystals: 10, needsConfirmation: false, modes: CHILD, timeOfDay: '19:30' },
  { key: 'waterPlant', icon: 'plant', category: 'home', primarySkill: 'home', crystals: 5, needsConfirmation: false, modes: CHILD, timeOfDay: '17:00' },
  { key: 'feedPet', icon: 'paw', category: 'home', primarySkill: 'home', secondarySkill: 'time', crystals: 10, needsConfirmation: true, modes: CHILD, timeOfDay: '08:00' },
  // Child: Escola e estudos
  { key: 'homework', icon: 'book', category: 'school', primarySkill: 'school', crystals: 15, needsConfirmation: true, modes: CHILD, timeOfDay: '15:00' },
  { key: 'read10', icon: 'book', category: 'school', primarySkill: 'school', crystals: 10, needsConfirmation: false, modes: CHILD, timeOfDay: '20:30' },
  { key: 'bringMaterial', icon: 'backpack', category: 'school', primarySkill: 'school', secondarySkill: 'organization', crystals: 5, needsConfirmation: false, modes: CHILD, timeOfDay: '07:00' },
  // Child: Tempo e rotina
  { key: 'wakeUpOnTime', icon: 'clock', category: 'self_care', primarySkill: 'time', crystals: 10, needsConfirmation: false, modes: CHILD, timeOfDay: '06:45' },
  { key: 'sleepOnTime', icon: 'moon', category: 'self_care', primarySkill: 'time', secondarySkill: 'self_care', crystals: 10, needsConfirmation: false, modes: CHILD, timeOfDay: '21:00' },

  // Teen: Cuidado comigo
  { key: 'sleepRoutine', icon: 'moon', category: 'self_care', primarySkill: 'self_care', secondarySkill: 'time', crystals: 10, needsConfirmation: false, modes: TEEN, timeOfDay: '22:30' },
  { key: 'hygieneSupplies', icon: 'shower', category: 'self_care', primarySkill: 'self_care', secondarySkill: 'organization', crystals: 10, needsConfirmation: false, modes: TEEN, timeOfDay: '19:00' },
  // Teen: Organização
  { key: 'tidyRoom', icon: 'broom', category: 'home', primarySkill: 'organization', crystals: 15, needsConfirmation: true, modes: TEEN, timeOfDay: '10:00' },
  { key: 'doLaundry', icon: 'shirt', category: 'home', primarySkill: 'organization', secondarySkill: 'home', crystals: 20, needsConfirmation: true, modes: TEEN, timeOfDay: '10:00' },
  // Teen: Casa e família
  { key: 'cookSimple', icon: 'pan', category: 'family', primarySkill: 'home', crystals: 20, needsConfirmation: true, modes: TEEN, timeOfDay: '12:00' },
  { key: 'helpShopping', icon: 'cart', category: 'family', primarySkill: 'home', secondarySkill: 'money', crystals: 15, needsConfirmation: false, modes: TEEN, timeOfDay: '17:00' },
  { key: 'siblingCare', icon: 'heart', category: 'family', primarySkill: 'home', crystals: 25, needsConfirmation: true, modes: TEEN, timeOfDay: '18:00' },
  // Teen: Escola e estudos
  { key: 'examPlan', icon: 'calendar', category: 'school', primarySkill: 'school', secondarySkill: 'time', crystals: 15, needsConfirmation: false, modes: TEEN, timeOfDay: '19:00' },
  { key: 'schoolDeadlines', icon: 'book', category: 'school', primarySkill: 'school', secondarySkill: 'organization', crystals: 10, needsConfirmation: false, modes: TEEN, timeOfDay: '18:00' },
  // Teen: Tempo e rotina
  { key: 'planWeek', icon: 'calendar', category: 'leisure', primarySkill: 'time', secondarySkill: 'organization', crystals: 15, needsConfirmation: false, modes: TEEN, timeOfDay: '18:00' },
  { key: 'keepAgreements', icon: 'clock', category: 'family', primarySkill: 'time', crystals: 10, needsConfirmation: false, modes: TEEN, timeOfDay: '20:00' },
  // Teen: Dinheiro
  { key: 'saveForGoal', icon: 'coin', category: 'leisure', primarySkill: 'money', crystals: 10, needsConfirmation: false, modes: TEEN, timeOfDay: '19:00' },
  { key: 'trackAllowance', icon: 'coin', category: 'family', primarySkill: 'money', secondarySkill: 'organization', crystals: 10, needsConfirmation: false, modes: TEEN, timeOfDay: '20:00' },
];
