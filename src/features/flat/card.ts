import { Alert } from 'react-native';

import type { PlaceCard } from '@/features/chat/store';
import type { RoomieLink } from '@/features/matching/types';
import type { Draft } from '@/features/profile/draft';

import { flatPhotosForCard } from './photos';

// "Show my flat" (hosts) and "Show our flat" (roomies who have a flat) in a chat's + menu.
// The card carries the flat's details and its photos; the photos open only for people in that chat.

type MenuItem = { text: string; onPress: () => void };

/** The + menu entry for sharing your flat, or none if you don't have one to share. */
export function shareFlatItems(
  draft: Pick<Draft, 'role' | 'host'>,
  roomie: RoomieLink | undefined,
  send: (m: { place: PlaceCard }) => void,
): MenuItem[] {
  const base = cardWithoutPhotos(draft, roomie);
  if (!base) return [];
  return [
    {
      text: draft.role === 'host' ? 'Show my flat' : 'Show our flat',
      onPress: () => {
        void flatPhotosForCard()
          .then((photos) => {
            const send_ = () => send({ place: { ...base, photos } });
            if (photos.length) return send_();
            Alert.alert('No photos yet', 'Send the flat without photos? You can add them under Photos of the flat.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Send without photos', onPress: send_ },
            ]);
          })
          .catch(() => send({ place: { ...base, photos: [] } }));
      },
    },
  ];
}

function cardWithoutPhotos(draft: Pick<Draft, 'role' | 'host'>, roomie: RoomieLink | undefined): PlaceCard | null {
  if (draft.role === 'host') {
    return {
      area: draft.host.area,
      rent: draft.host.rentPerRoom,
      billsIncluded: draft.host.billsIncluded,
      bedrooms: draft.host.roomsFree + 1,
      photoHashes: [],
      notes: draft.host.headline,
      ownFlat: true,
    };
  }
  const flat = roomie?.plan === 'have_flat' ? roomie.flat : undefined;
  if (!flat) return null;
  return {
    area: flat.area,
    rent: flat.rent,
    billsIncluded: flat.billsIncluded,
    bedrooms: flat.bedrooms ?? 3,
    photoHashes: [],
    notes: flat.notes ?? '',
    ownFlat: true,
  };
}
