import Image from "next/image";
import Link from "next/link";
import type { Person } from "@/lib/content/demo";

export function MemberStack({ people, label = "Members", limit = 4 }: { people: readonly Person[]; label?: string; limit?: number }) {
  const visible = people.slice(0, limit);
  const remaining = people.length - visible.length;
  return <div className="member-stack" aria-label={`${people.length} ${label.toLowerCase()}`}><div className="member-stack-avatars">{visible.map((person) => <Link href={`/people/${person.handle}`} key={person.handle} className="member-avatar" aria-label={`View ${person.name}'s profile`}><Image src={person.avatar} alt="" fill sizes="42px" /></Link>)}{remaining > 0 && <span className="member-avatar member-avatar-count">+{remaining}</span>}</div><span>{people.length} {label}</span></div>;
}
