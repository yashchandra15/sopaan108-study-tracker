// Array positions are saved on accounts and in offline backups. Only append rooms.
type Room={name:string,category:'Meditation'|'Workspace'|'Nature'|'Aesthetic'|'Spiritual',sound:number,portrait?:boolean,width?:number,position?:string}
export const originalRoom=3
export const catalogue:readonly Room[]=[
 {name:'Japanese Zen Garden',category:'Meditation',sound:3},
 {name:'Cozy Library',category:'Workspace',sound:9},
 {name:'Rainy Night',category:'Aesthetic',sound:1},
 {name:'Mountain Retreat',category:'Nature',sound:3},
 {name:'Space Station',category:'Aesthetic',sound:7},
 {name:'Cyberpunk City',category:'Aesthetic',sound:2},
 {name:'Forest Cabin',category:'Nature',sound:5},
 {name:'Beach Sunset',category:'Nature',sound:4},
 {name:'Himalayan Meditation Room',category:'Meditation',sound:11},
 {name:'Minimal Workspace',category:'Workspace',sound:0},
 {name:'Cloud Sea',category:'Nature',sound:4},
 {name:'Summit Trail',category:'Nature',sound:3},
 {name:'Misty Castle',category:'Aesthetic',sound:11},
 {name:'Window Seat',category:'Workspace',sound:1},
 {name:'Premanand · Garden Blessing',category:'Spiritual',sound:11,portrait:true,width:1535,position:'50% 46%'},
 {name:'Premanand · Kirtan',category:'Spiritual',sound:11,portrait:true,width:736,position:'32% 17%'},
 {name:'Saffron Stillness',category:'Meditation',sound:11,portrait:true,width:1638,position:'50% 6%'},
 {name:'Midnight Reflection',category:'Meditation',sound:11,portrait:true,width:1637,position:'48% 3%'},
 {name:'The Golden Chariot',category:'Spiritual',sound:11,portrait:true,width:800,position:'50% 33%'},
 {name:'Devi · Floral Darshan',category:'Spiritual',sound:11,portrait:true,width:853,position:'50% 42%'},
 {name:'Osho · Silent Gaze',category:'Meditation',sound:11,portrait:true,width:1300,position:'50% 10%'},
 {name:'Osho · Quiet Moment',category:'Meditation',sound:11,width:1024,position:'62% 0%'},
 {name:'Sri Vidya · Temple Lamps',category:'Spiritual',sound:11,width:1440,position:'50% 38%'},
 {name:'Devi · Sri Yantra',category:'Spiritual',sound:11,portrait:true,width:736,position:'50% 21%'}
]
export const roomImage=(id:number,small=false)=>'/focus/room'+id+(catalogue[id].width?(small?'-sm.webp':'.webp'):'.svg')
