import { ageInYears, type ChildMember, type LocalDate } from '@hackathon/core';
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
      <Badge icon="child">{messages.childModes[child.mode].label}</Badge>
      {child.paired ? (
        <Badge variant="success" icon="check">
          {text.phonePaired}
        </Badge>
      ) : (
        <Badge variant="muted" icon="close">
          {text.phoneNotPaired}
        </Badge>
      )}
    </div>
  );
}
