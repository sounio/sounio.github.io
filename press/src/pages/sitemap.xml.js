import {entries,origin} from '../lib/library.js'
export const GET=()=>new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/','/tidelines/','/old/','/archives/',...entries.map(p=>p.url)].map(url=>'<url><loc>'+origin+url+'</loc></url>').join('')+'</urlset>')
