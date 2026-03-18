'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';
import type { Profile, Subscription, Avatar } from '@/types';

interface AppContextValue {
  user: User | null;
  profile: Profile | null;
  subscription: Subscription | null;
  avatar: Avatar | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  refreshAvatar: () => Promise<void>;
}

const AppContext = createContext<AppContextValue>({
  user: null, profile: null, subscription: null, avatar: null,
  loading: true, refreshProfile: async () => {}, refreshAvatar: async () => {},
});

export function useAppContext() {
  return useContext(AppContext);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUserData = async (u: User) => {
    const [{ data: p }, { data: s }, { data: a }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', u.id).single(),
      supabase.from('subscriptions').select('*').eq('coach_id', u.id).single(),
      supabase.from('avatars').select('*').eq('coach_id', u.id).single(),
    ]);
    setProfile(p);
    setSubscription(s);
    setAvatar(a);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) loadUserData(session.user).finally(() => setLoading(false));
      else setLoading(false);
    });

    const { data: { subscription: authSub } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      if (session?.user) loadUserData(session.user);
      else { setProfile(null); setSubscription(null); setAvatar(null); }
    });

    return () => authSub.unsubscribe();
  }, []);

  const refreshProfile = async () => {
    if (!user) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    setProfile(data);
  };

  const refreshAvatar = async () => {
    if (!user) return;
    const { data } = await supabase.from('avatars').select('*').eq('coach_id', user.id).single();
    setAvatar(data);
  };

  return (
    <AppContext.Provider value={{ user, profile, subscription, avatar, loading, refreshProfile, refreshAvatar }}>
      {children}
    </AppContext.Provider>
  );
}
