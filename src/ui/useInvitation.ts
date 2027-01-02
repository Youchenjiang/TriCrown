/**
 * The room somebody was sent to: the camera of the phone read its QR code and opened the app
 */

import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { readRoomLink } from '../net/roomLink';
import { canPlayOnline, useOnlineStore } from '../store/onlineStore';

/** Where the room is, or `unreadable` when the link is not one of ours */
export type Invitation = string[] | 'unreadable';

/** The app goes on while Android takes its screen away, and then tells the same link again */
let lastLink: string | null = null;

export function useInvitation(): [Invitation | null, () => void] {
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  useEffect(() => {
    if (!canPlayOnline) return;
    let isGone = false;
    const take = (link: string) => {
      lastLink = link;
      if (!isGone) setInvitation(readRoomLink(link) ?? 'unreadable');
    };
    const subscription = Linking.addEventListener('url', ({ url }) => take(url));
    Linking.getInitialURL()
      .then(link => {
        const isInRoom = useOnlineStore.getState().stage !== 'lobby';
        if (link && !(link === lastLink && isInRoom)) take(link);
      })
      .catch(() => {}); // Opened as usual, then
    return () => {
      isGone = true;
      subscription.remove();
    };
  }, []);
  return [invitation, useCallback(() => setInvitation(null), [])];
}
