import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { LoginWall } from '../components/login-seed/LoginWall';

/** Login: the same moving photo wall on PC and phone, Google login only. */
export const Login: React.FC = () => {
    const isDesktop = useIsDesktop();
    return <LoginWall pc={isDesktop} />;
};
