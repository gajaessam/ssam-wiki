import type { Curation, DocData, Post, Wiki } from './types'

export type Status = 'new' | 'edited' | 'picked' | 'out'

export function statusOf(p: Post, cur: Curation): Status {
  const c = cur[p.id]
  if (!c) return 'new'
  return c.rev === p.updatedAt ? c.s : 'edited'
}

/** 담은 글을 대표 글과 거기에 묶인 글로 정리한다. 대표 글이 빠지면 묶인 글은 다시 독립한다. */
export function groupPicked(posts: Post[], cur: Curation) {
  const picked = posts.filter((p) => statusOf(p, cur) === 'picked').sort((a, b) => a.createdAt - b.createdAt)
  const byId = new Map(picked.map((p) => [p.id, p]))
  const leadOf = (p: Post) => {
    const into = cur[p.id].into
    const lead = into ? byId.get(into) : undefined
    return lead && !cur[lead.id].into && lead.sectionId === p.sectionId ? lead : null
  }
  return picked.filter((p) => !leadOf(p)).map((lead) => ({ lead, merged: picked.filter((p) => leadOf(p)?.id === lead.id) }))
}

export function buildDoc(w: Wiki, posts: Post[], cur: Curation, includePrivate: boolean): DocData {
  const sections = w.sections.filter((s) => !s.hidden && (includePrivate || !s.private))
  const used: Post[] = []
  const out = sections.map((s) => ({
    id: s.id, title: s.title, style: s.style, private: s.private,
    entries: groupPicked(posts.filter((p) => p.sectionId === s.id), cur).map(({ lead, merged }) => {
      used.push(lead, ...merged)
      return { id: lead.id, text: lead.text, count: new Set([lead, ...merged].map((p) => p.authorId)).size }
    }),
  }))
  return {
    title: w.title, teacherName: w.teacherName, school: w.school, grade: w.grade, className: w.className,
    year: w.year, profile: w.profile, sections: out,
    contributors: new Set(used.map((p) => p.authorId)).size,
    updatedAt: used.reduce((m, p) => Math.max(m, p.updatedAt), w.createdAt),
  }
}

/** 공개본에는 작성자를 짐작할 수 있는 글 id를 남기지 않는다. */
export function toPublic(d: DocData): DocData {
  return { ...d, sections: d.sections.filter((s) => !s.private).map((s) => ({ ...s, entries: s.entries.map((e, i) => ({ ...e, id: `${s.id}-${i}` })) })) }
}

export function unpickedAuthors(w: Wiki, posts: Post[], cur: Curation): string[] {
  const pub = new Set(w.sections.filter((s) => !s.private && !s.hidden).map((s) => s.id))
  const all = posts.filter((p) => pub.has(p.sectionId))
  const ok = new Set(all.filter((p) => statusOf(p, cur) === 'picked').map((p) => p.authorId))
  return [...new Set(all.map((p) => p.authorId))].filter((a) => !ok.has(a))
}
