'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Subject } from '@/lib/attendance';
import type { User } from '@supabase/supabase-js';

const LOCAL_STORAGE_KEY = 'clock_it_subjects_v1';

export function useClockItSync() {
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<User | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const fetchCloudSubjects = useCallback(
    async (userId: string) => {
      const { data, error } = await supabase
        .from('subjects')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });

      if (!error && data) {
        setSubjects(data as Subject[]);
      }
    },
    [supabase]
  );

  const migrateLocalToCloud = useCallback(
    async (userId: string) => {
      const rawLocal = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!rawLocal) return;

      const localSubjects: Subject[] = JSON.parse(rawLocal);
      if (localSubjects.length === 0) return;

      setSyncing(true);
      const payload = localSubjects.map(
        ({ name, code, attended, total, target_percentage }) => ({
          user_id: userId,
          name,
          code: code || null,
          attended,
          total,
          target_percentage,
        })
      );

      const { error } = await supabase.from('subjects').insert(payload);
      if (!error) {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
      }
      setSyncing(false);
    },
    [supabase]
  );

  useEffect(() => {
    let active = true;

    async function init() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;

      const currentUser = session?.user ?? null;
      setUser(currentUser);

      if (currentUser) {
        await fetchCloudSubjects(currentUser.id);
      } else {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (saved) setSubjects(JSON.parse(saved));
      }
      if (active) setLoading(false);
    }

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const authUser = session?.user ?? null;
      setUser(authUser);
      if (authUser) {
        await migrateLocalToCloud(authUser.id);
        await fetchCloudSubjects(authUser.id);
      } else {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        setSubjects(saved ? JSON.parse(saved) : []);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, fetchCloudSubjects, migrateLocalToCloud]);

  const saveLocal = (updated: Subject[]) => {
    setSubjects(updated);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
  };

  const addSubject = useCallback(
    async (newSub: Omit<Subject, 'id'>) => {
      if (user) {
        const { data, error } = await supabase
          .from('subjects')
          .insert([{ ...newSub, user_id: user.id }])
          .select()
          .single();

        if (!error && data) {
          setSubjects((prev) => [...prev, data as Subject]);
        }
      } else {
        const guestSub: Subject = { ...newSub, id: crypto.randomUUID() };
        saveLocal([...subjects, guestSub]);
      }
    },
    [user, subjects, supabase]
  );

  const logLecture = useCallback(
    async (id: string, isPresent: boolean) => {
      const target = subjects.find((s) => s.id === id);
      if (!target) return;

      const updatedFields = {
        attended: isPresent ? target.attended + 1 : target.attended,
        total: target.total + 1,
      };

      const nextList = subjects.map((s) =>
        s.id === id ? { ...s, ...updatedFields } : s
      );
      setSubjects(nextList);

      if (user) {
        await supabase.from('subjects').update(updatedFields).eq('id', id);
      } else {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextList));
      }
    },
    [user, subjects, supabase]
  );

  const deleteSubject = useCallback(
    async (id: string) => {
      const nextList = subjects.filter((s) => s.id !== id);
      setSubjects(nextList);

      if (user) {
        await supabase.from('subjects').delete().eq('id', id);
      } else {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextList));
      }
    },
    [user, subjects, supabase]
  );

  const signInWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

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
