import type {MetadataRoute} from 'next'
export default function manifest():MetadataRoute.Manifest{
 return {name:'Sopaan108 Study Tracker',short_name:'Sopaan108',start_url:'/',display:'standalone',background_color:'#fafaf9',theme_color:'#fa6439',
 icons:[192,512].map(size=>({src:'/focus/icon'+size+'.png',sizes:size+'x'+size,type:'image/png'}))}
}
