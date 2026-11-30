'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

export interface Subject {
  id: string;
  name: string;
  attended: number;
  total: number;
  target_percentage?: number;
}

export interface NewSubjectInput {
  name: string;
  attended: number;
  total: number;
  target_percentage?: number;
}

const LOCAL_SUBJECTS_KEY = 'clock_it_subjects_v1';

function createLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function useClockItSync() {
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState<User | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);

  const subjectsRef = useRef<Subject[]>([]);
  subjectsRef.current = subjects;

  const persistLocal = useCallback((next: Subject[]) => {
    subjectsRef.current = next;
    setSubjects(next);
    try {
      localStorage.setItem(LOCAL_SUBJECTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private mode errors
    }
  }, []);

  const loadCloudSubjects = useCallback(
    async (userId: string) => {
      setSyncing(true);
      try {
        const { data, error } = await supabase
          .from('subjects')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: true });

        if (!error && Array.isArray(data)) {
          const mapped: Subject[] = data.map((row) => ({
            id: String(row.id),
            name: String(row.name ?? ''),
            attended: Number(row.attended ?? 0),
            total: Number(row.total ?? 0),
            target_percentage:
              typeof row.target_percentage === 'number' ? row.target_percentage : 85,
          }));
          persistLocal(mapped);
        }
      } catch {
        // Keep local subjects if cloud fetch fails
      } finally {
        setSyncing(false);
      }
    },
    [persistLocal, supabase]
  );

  useEffect(() => {
    let active = true;

    try {
      const saved = localStorage.getItem(LOCAL_SUBJECTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          subjectsRef.current = parsed;
          setSubjects(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const currentUser = data.session?.user ?? null;
        setUser(currentUser);
        if (currentUser) {
          void loadCloudSubjects(currentUser.id);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void loadCloudSubjects(nextUser.id);
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadCloudSubjects, supabase]);

  const addSubject = useCallback(
    async (input: NewSubjectInput): Promise<Subject | null> => {
      const cleanName = input.name.trim().replace(/\s+/g, ' ');
      if (!cleanName) return null;

      const attended = Math.max(0, Number(input.attended) || 0);
      const total = Math.max(attended, Number(input.total) || 0);
      const targetPercentage = input.target_percentage ?? 85;

      const draft: Subject = {
        id: createLocalId(),
        name: cleanName,
        attended,
        total,
        target_percentage: targetPercentage,
      };

      if (!user) {
        persistLocal([...subjectsRef.current, draft]);
        return draft;
      }

      setSyncing(true);
      try {
        const { data, error } = await supabase
          .from('subjects')
          .insert({
            user_id: user.id,
            name: cleanName,
            attended,
            total,
            target_percentage: targetPercentage,
          })
          .select()
          .single();

        if (!error && data) {
          const created: Subject = {
            id: String(data.id),
            name: String(data.name ?? cleanName),
            attended: Number(data.attended ?? attended),
            total: Number(data.total ?? total),
            target_percentage:
              typeof data.target_percentage === 'number'
                ? data.target_percentage
                : targetPercentage,
          };
          persistLocal([...subjectsRef.current, created]);
          return created;
        }
      } catch {
        // Fallback to local subject if insert fails
      } finally {
        setSyncing(false);
      }

      persistLocal([...subjectsRef.current, draft]);
      return draft;
    },
    [persistLocal, supabase, user]
  );

  const logLecture = useCallback(
    async (subjectId: string, present: boolean): Promise<void> => {
      const current = subjectsRef.current.find((s) => s.id === subjectId);
      if (!current) return;

      const nextAttended = current.attended + (present ? 1 : 0);
      const nextTotal = current.total + 1;

      const updatedList = subjectsRef.current.map((s) =>
        s.id === subjectId ? { ...s, attended: nextAttended, total: nextTotal } : s
      );
      persistLocal(updatedList);

      if (!user) return;

      setSyncing(true);
      try {
        await supabase
          .from('subjects')
          .update({ attended: nextAttended, total: nextTotal })
          .eq('id', subjectId)
          .eq('user_id', user.id);
      } catch {
        // Local state already updated
      } finally {
        setSyncing(false);
      }
    },
    [persistLocal, supabase, user]
  );

  const deleteSubject = useCallback(
    async (subjectId: string): Promise<void> => {
      const filtered = subjectsRef.current.filter((s) => s.id !== subjectId);
      persistLocal(filtered);

      if (!user) return;

      setSyncing(true);
      try {
        await supabase
          .from('subjects')
          .delete()
          .eq('id', subjectId)
          .eq('user_id', user.id);
      } catch {
        // Local state already updated
      } finally {
        setSyncing(false);
      }
    },
    [persistLocal, supabase, user]
  );

  const signInWithGoogle = useCallback(async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    });
  }, [supabase]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
  }, [supabase]);

  return {
    user,
    subjects,
    loading,
    syncing,
    addSubject,
    logLecture,
    deleteSubject,
    signInWithGoogle,
    signOut,
  };
}
