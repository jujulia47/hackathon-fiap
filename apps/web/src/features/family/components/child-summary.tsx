import { ageInYears, type ChildMember, type LocalDate } from '@hackathon/core';
import { ChildIcon, SlashCircleIcon } from '@/components/icons';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { messages } from '@/messages/pt-BR';

const text = messages.children;

/** Avatar, age, mode and phone of a child: the body of the cards in the lists of children. */
export function ChildSummary({ child, today }: { child: ChildMember; today: LocalDate }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Avatar name={child.displayName} color={child.avatarColor} decorative />
      <p className="text-body text-ink-muted">{text.age(ageInYears(child.birthMonth, today))}</p>
      <Badge icon={<ChildIcon />}>{messages.childModes[child.mode].label}</Badge>
      {/* Pairing the phone comes in block 3: for now no child has one. */}
      {child.paired ? null : <Badge icon={<SlashCircleIcon />}>{text.phoneNotPaired}</Badge>}
    </div>
  );
}
