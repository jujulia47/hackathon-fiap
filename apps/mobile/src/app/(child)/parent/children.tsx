import { ChildrenScreen } from '@/features/guardian/components/children-screen';

/** No "Usar como" here: the phone is already the child's (B5-0). */
export default function ParentsChildrenRoute() {
  return <ChildrenScreen actAs={false} />;
}
