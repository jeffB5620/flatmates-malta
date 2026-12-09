-- Music on profiles: "My anthem" (one song) and "Top artists" (up to 5), picked with Apple's public
-- iTunes Search API. Only Apple ids and names are stored: artwork, previews and links are looked up
-- from Apple when a profile is shown, so nobody can put their own links or images on a profile.
--
-- anthem:      { "id": <track id>, "title": "...", "artist": "..." }  or null
-- top_artists: [ { "id": <artist id>, "name": "...", "albumId": <album id for the picture> }, ... ]

create function valid_music(anthem jsonb, artists jsonb) returns boolean
language sql immutable set search_path = public as $$
  select
    (anthem is null or (
      jsonb_typeof(anthem) = 'object'
      and coalesce(jsonb_typeof(anthem -> 'id'), '') = 'number'
      and char_length(coalesce(anthem ->> 'title', '')) between 1 and 200
      and char_length(coalesce(anthem ->> 'artist', '')) between 1 and 200
    ))
    and jsonb_typeof(artists) = 'array'
    and jsonb_array_length(artists) <= 5
    and not exists (
      select 1 from jsonb_array_elements(artists) a
      where coalesce(jsonb_typeof(a -> 'id'), '') <> 'number'
         or coalesce(jsonb_typeof(a -> 'albumId'), '') <> 'number'
         or char_length(coalesce(a ->> 'name', '')) not between 1 and 200
    );
$$;

alter table profiles
  add column anthem jsonb,
  add column top_artists jsonb not null default '[]',
  add constraint music_shape check (valid_music(anthem, top_artists));

grant insert (anthem, top_artists) on profiles to authenticated;
grant update (anthem, top_artists) on profiles to authenticated;
