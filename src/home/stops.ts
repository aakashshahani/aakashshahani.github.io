/** The film on the front page: what was made, and the place on the globe that it is about. */
export interface Stop { id: string; name: string; place: string; lat: number; lng: number }

export const FILM: Stop[] = [
  { id: 'highwater', name: 'highwater', place: 'Tampa Bay', lat: 27.7, lng: -82.6 },
  { id: 'tickforge', name: 'tickforge', place: 'Nasdaq, New York', lat: 40.757, lng: -73.986 },
  { id: 'urbanflow', name: 'UrbanFlow', place: 'New York', lat: 40.73, lng: -73.94 },
  { id: 'hongkong', name: 'Hong Kong', place: 'Hong Kong', lat: 22.294, lng: 114.17 },
]
