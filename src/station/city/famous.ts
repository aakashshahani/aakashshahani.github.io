/** Where those stand that wear lights of their own, in the order below. */
export const TOWERS = [[-1026, 1708], [-1238, 1033], [236, 1617], [-1711, 1108], [-1115, 1669], [-1149, -951]] as const
/** The towers everybody knows by their lights. Places and heights are read off the scan itself. */
export const FAMOUS = `
  float line( float d, float r ) { float p = fwidth( d ); return smoothstep( r + p, r, abs( d ) ) * min( 1.0, r * 2.0 / max( p, 1e-3 ) + 0.35 ); }
  vec3 hue( float h ) { return clamp( abs( fract( h + vec3( 0.0, 0.667, 0.333 ) ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 ); }
  vec3 famous( vec3 w, vec3 n, vec2 side ) {
    vec2 p; float s;
    // Bank of China: white lines along the edges and crossed over the faces, four squares high
    p = w.xz - BOC.xy; if ( dot( p, p ) < 1300.0 && w.y > 18.0 ) {
      s = dot( p, side ); float half_ = 26.0, m = 52.0, v = mod( w.y - BOC.z, m ) / m; float x = abs( s ) / half_, l = max( line( ( x - 1.0 ) * half_, 0.8 ), max( line( ( x - abs( v * 2.0 - 1.0 ) ) * half_ * 0.7, 0.7 ), line( ( v - 0.5 ) * m, 0.0 ) ) );
      return vec3( 0.92, 0.97, 1.0 ) * l * 3.2;
    }
    // Two IFC: a white crown, and light washing up to it
    p = w.xz - vec2( -1238.0, 1033.0 ); if ( dot( p, p ) < 1500.0 && w.y > 60.0 ) { s = dot( p, side ); float fin = 0.45 + 0.55 * smoothstep( 0.4, 0.0, abs( fract( s / 4.2 ) - 0.5 ) ); return vec3( 1.0, 0.95, 0.86 ) * fin * ( 2.4 * smoothstep( 372.0, 402.0, w.y ) + 0.30 * smoothstep( 250.0, 372.0, w.y ) + 0.03 ); }
    // Central Plaza: gold up the corners, and four bars at the top that tell the time by their colour
    p = w.xz - vec2( 236.0, 1617.0 ); if ( dot( p, p ) < 1500.0 && w.y > 60.0 ) { s = dot( p, side ); float bar = line( mod( s + 5.0, 10.0 ) - 5.0, 0.55 ); float top = smoothstep( 268.0, 274.0, w.y ); return mix( vec3( 1.0, 0.62, 0.22 ) * bar * 0.9, hue( 0.12 + floor( ( w.y - 270.0 ) / 12.0 ) * 0.13 + t * 0.01 ) * 1.9, top * step( 0.35, fract( w.y / 12.0 ) ) ); }
    // The Center: every floor a strip of one slowly changing colour
    p = w.xz - vec2( -1711.0, 1108.0 ); if ( dot( p, p ) < 1300.0 && w.y > 30.0 ) { float strip = smoothstep( 0.32, 0.18, abs( fract( w.y / 7.8 ) - 0.5 ) ); return hue( 0.62 + w.y * 0.0005 + t * 0.012 ) * ( 0.2 + 1.3 * strip ) * 0.5; }
    // Cheung Kong Center: a net of small white lamps
    p = w.xz - vec2( -1115.0, 1669.0 ); if ( dot( p, p ) < 1500.0 && w.y > 40.0 ) { s = dot( p, side ); vec2 g = abs( fract( vec2( s / 7.2, w.y / 8.4 ) ) - 0.5 ); return vec3( 1.0, 0.93, 0.8 ) * smoothstep( 0.26, 0.08, length( g ) ) * 1.6; }
    // ICC: the whole face is a screen, here with waves of light rising up it
    p = w.xz - ICC.xy; if ( dot( p, p ) < 2600.0 && w.y > 50.0 ) { s = dot( p, side ); float a = ns( vec2( s * 0.045, w.y * 0.018 - t * 0.35 ) ), b = ns( vec2( s * 0.09 + 7.0, w.y * 0.04 - t * 0.7 ) ); float dots = 0.5 + 0.5 * step( 0.3, fract( w.y / 4.2 ) ); return ( mix( vec3( 0.10, 0.28, 1.0 ), vec3( 0.95, 0.30, 0.75 ), a ) * smoothstep( 0.42, 0.75, a * 0.6 + b * 0.5 ) * 0.62 + vec3( 0.03, 0.05, 0.12 ) ) * dots; }
    return vec3( 0.0 );
  }`.replaceAll('BOC', 'vec3( -1026.0, 1708.0, 8.0 )').replaceAll('ICC', 'vec3( -1149.0, -951.0, 0.0 )')
