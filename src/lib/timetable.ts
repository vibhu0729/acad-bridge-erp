export type TtSection = { id: string; name: string };
export type TtSubject = { id: string; name: string; teacher_id: string; sessions_per_week: number };

export type TtSlot = { day: number; period: number; subject_id: string; teacher_id: string };

export type TtGenResult = {
  entries: (TtSlot & { section_id: string })[];
  unplaced: { section: string; subject: string }[];
};

export const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const periodLabels = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];

export function generateTimetable(
  sections: TtSection[],
  subjects: TtSubject[],
  workingDays: number,
  periodsPerDay: number,
): TtGenResult {
  const entries: (TtSlot & { section_id: string })[] = [];
  const unplaced: { section: string; subject: string }[] = [];
  const teacherBusy = new Set<string>();
  const sectionBusy = new Set<string>();
  const subjectDayUse = new Map<string, Set<number>>();

  const slotKey = (id: string, d: number, p: number) => `${id}:${d}:${p}`;

  const heaviestFirst = [...subjects].sort((a, b) => b.sessions_per_week - a.sessions_per_week);

  for (const section of sections) {
    const wishlist: TtSubject[] = [];
    for (const subject of heaviestFirst) {
      for (let i = 0; i < subject.sessions_per_week; i += 1) wishlist.push(subject);
    }

    // Deal sessions round-robin across days so copies of one subject spread out.
    const perDay: TtSubject[][] = Array.from({ length: workingDays }, () => []);
    wishlist.forEach((subject, i) => perDay[i % workingDays].push(subject));

    for (let d = 0; d < workingDays; d += 1) {
      for (const subject of perDay[d]) {
        let placed = false;
        for (let p = 0; p < periodsPerDay && !placed; p += 1) {
          const sKey = slotKey(section.id, d, p);
          const tKey = slotKey(subject.teacher_id, d, p);
          if (sectionBusy.has(sKey) || teacherBusy.has(tKey)) continue;
          sectionBusy.add(sKey);
          teacherBusy.add(tKey);
          const usageKey = `${section.id}:${subject.id}`;
          if (!subjectDayUse.has(usageKey)) subjectDayUse.set(usageKey, new Set());
          subjectDayUse.get(usageKey)!.add(d);
          entries.push({ section_id: section.id, day: d, period: p, subject_id: subject.id, teacher_id: subject.teacher_id });
          placed = true;
        }
        if (!placed) {
          // This day was full; try any other slot in the week.
          outer: for (let d2 = 0; d2 < workingDays; d2 += 1) {
            for (let p2 = 0; p2 < periodsPerDay; p2 += 1) {
              const sKey = slotKey(section.id, d2, p2);
              const tKey = slotKey(subject.teacher_id, d2, p2);
              if (sectionBusy.has(sKey) || teacherBusy.has(tKey)) continue;
              sectionBusy.add(sKey);
              teacherBusy.add(tKey);
              const usageKey = `${section.id}:${subject.id}`;
              if (!subjectDayUse.has(usageKey)) subjectDayUse.set(usageKey, new Set());
              subjectDayUse.get(usageKey)!.add(d2);
              entries.push({ section_id: section.id, day: d2, period: p2, subject_id: subject.id, teacher_id: subject.teacher_id });
              placed = true;
              break outer;
            }
          }
        }
        if (!placed) unplaced.push({ section: section.name, subject: subject.name });
      }
    }
  }

  return { entries, unplaced };
}
