import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const socket = io();
const game = document.querySelector("#game");
const lobby = document.querySelector("#lobby");
const notice = document.querySelector("#notice");
const healthEl = document.querySelector("#health");
const countEl = document.querySelector("#count");
const killsEl = document.querySelector("#kills");
const scoreList = document.querySelector("#scores");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91b6ca);
scene.fog = new THREE.Fog(0x91b6ca, 22, 65);
const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, .1, 100);
camera.position.set(0, 1.7, 0);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
game.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd8edff, 0x35404a, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(8,18,5); sun.castShadow=true; scene.add(sun);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(50,50), new THREE.MeshStandardMaterial({color:0x53616b,roughness:1}));
floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; scene.add(floor);
const grid = new THREE.GridHelper(48,48,0x82929a,0x657780); grid.position.y=.012; scene.add(grid);

const obstacles = [];
function box(x,y,z,sx,sy,sz,color=0x526575){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),new THREE.MeshStandardMaterial({color,roughness:.85}));
  mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);obstacles.push({x,z,sx,sz});return mesh;
}
for(let i=-24;i<=24;i+=8){box(i,1, -24,7,2,1,0x344858);box(i,1,24,7,2,1,0x344858);box(-24,1,i,1,2,7,0x344858);box(24,1,i,1,2,7,0x344858);}
box(-7,1,-7,5,2,2,0x6b5948);box(7,1,-7,5,2,2,0x526b5c);
box(-7,1,7,5,2,2,0x526b5c);box(7,1,7,5,2,2,0x6b5948);
box(0,1,0,2,2,7,0x465c70);box(-13,1,0,2,2,5,0x7a6651);box(13,1,0,2,2,5,0x7a6651);
for(let i=0;i<12;i++){const x=(Math.random()-.5)*40,z=(Math.random()-.5)*40;if(Math.abs(x)<10&&Math.abs(z)<10)continue;box(x,.65,z,1.3,1.3,1.3,0x536c61);}

const remote = new Map();
function makeAvatar(p){
 const group=new THREE.Group();
 const mat=new THREE.MeshStandardMaterial({color:p.color||0x39b8ff});
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.75,4,8),mat);body.position.y=1.05;body.castShadow=true;group.add(body);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.23,12,10),new THREE.MeshStandardMaterial({color:0xd6ad91}));head.position.y=1.72;group.add(head);
 const visor=new THREE.Mesh(new THREE.BoxGeometry(.3,.09,.08),new THREE.MeshStandardMaterial({color:0x172532,metalness:.4}));visor.position.set(0,1.76,-.19);group.add(visor);
 const gun=new THREE.Mesh(new THREE.BoxGeometry(.13,.13,.65),new THREE.MeshStandardMaterial({color:0x202a32,metalness:.7}));gun.position.set(.3,1.25,-.42);group.add(gun);
 const bar=new THREE.Mesh(new THREE.BoxGeometry(.9,.08,.06),new THREE.MeshBasicMaterial({color:0x21df79}));bar.position.y=2.1;group.add(bar);
 group.userData={bar};scene.add(group);return group;
}
let myId=null, joined=false, myHealth=100, myKills=0, yaw=0, pitch=0, keys={}, fireCooldown=0;
const player={x:0,z:0};
function addRemote(p){if(p.id===myId)return;let old=remote.get(p.id);if(old){old.mesh.position.set(p.x,0,p.z);old.mesh.rotation.y=p.yaw;old.health=p.health;old.mesh.userData.bar.scale.x=Math.max(.01,p.health/100);return;}const mesh=makeAvatar(p);mesh.position.set(p.x,0,p.z);remote.set(p.id,{mesh,health:p.health,name:p.name});}
function removeRemote(id){const p=remote.get(id);if(p){scene.remove(p.mesh);remote.delete(id);}}
function syncHud(){healthEl.textContent=myHealth;countEl.textContent=remote.size+1;killsEl.textContent=myKills;}
function updateBoard(list){scoreList.innerHTML="";list.sort((a,b)=>b.score-a.score).slice(0,8).forEach(p=>{const li=document.createElement("li");li.textContent=`${p.name} — ${p.score}`;scoreList.appendChild(li);});countEl.textContent=list.length;}
socket.on("welcome",data=>{myId=data.id;data.players.forEach(addRemote);});
socket.on("playerJoined",p=>{addRemote(p);notice.textContent=p.name+" joined";setTimeout(()=>notice.textContent="",1800);});
socket.on("playerMoved",p=>addRemote(p));
socket.on("playerState",p=>addRemote(p));
socket.on("playerLeft",p=>{removeRemote(p.id);notice.textContent=p.name+" left";setTimeout(()=>notice.textContent="",1500);});
socket.on("leaderboard",updateBoard);
socket.on("elimination",d=>{myKills=d.score;killsEl.textContent=myKills;notice.textContent="ELIMINATED "+d.victim+"!";setTimeout(()=>notice.textContent="",1500);});
socket.on("respawned",()=>{myHealth=100;healthEl.textContent=myHealth;notice.textContent="RESPAWNED";setTimeout(()=>notice.textContent="",1300);});
socket.on("shotFired",()=>{});
socket.on("connect_error",()=>notice.textContent="Connection problem — retrying...");

function join(){
 if(joined)return;
 socket.emit("join",{name:document.querySelector("#name").value});
 joined=true;lobby.style.display="none";
 renderer.domElement.requestPointerLock?.();
}
document.querySelector("#join").addEventListener("click",join);
document.querySelector("#name").addEventListener("keydown",e=>{if(e.key==="Enter")join();});
renderer.domElement.addEventListener("click",()=>{if(joined&&document.pointerLockElement!==renderer.domElement)renderer.domElement.requestPointerLock?.();});
document.addEventListener("mousemove",e=>{if(document.pointerLockElement===renderer.domElement){yaw-=e.movementX*.0022;pitch=Math.max(-.8,Math.min(.8,pitch-e.movementY*.002));}});
document.addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true;});
document.addEventListener("keyup",e=>{keys[e.key.toLowerCase()]=false;});
document.addEventListener("mousedown",e=>{if(e.button===0)shoot();});
function shoot(){if(!joined||fireCooldown>0)return;fireCooldown=.22;socket.emit("shoot",{yaw});}
document.querySelector("#mobileFire").addEventListener("touchstart",e=>{e.preventDefault();shoot();},{passive:false});
document.querySelectorAll("[data-key]").forEach(btn=>{
 const k=btn.dataset.key;
 btn.addEventListener("touchstart",e=>{e.preventDefault();keys[k]=true;},{passive:false});
 ["touchend","touchcancel"].forEach(ev=>btn.addEventListener(ev,()=>keys[k]=false));
});

function collides(x,z){
 if(Math.abs(x)>23||Math.abs(z)>23)return true;
 return obstacles.some(o=>Math.abs(x-o.x)<o.sx/2+.35&&Math.abs(z-o.z)<o.sz/2+.35);
}
let lastSend=0,lastTime=performance.now();
function animate(now){
 requestAnimationFrame(animate);
 const dt=Math.min((now-lastTime)/1000,.05);lastTime=now;
 if(joined){
   fireCooldown=Math.max(0,fireCooldown-dt);
   const f=(keys.w?1:0)-(keys.s?1:0),s=(keys.d?1:0)-(keys.a?1:0);
   const speed=7*dt, dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed;
   if(!collides(player.x+dx,player.z))player.x+=dx;
   if(!collides(player.x,player.z+dz))player.z+=dz;
   camera.position.set(player.x,1.7,player.z);
   camera.rotation.order="YXZ";camera.rotation.set(pitch,yaw,0);
   if(now-lastSend>50){socket.emit("move",{x:player.x,z:player.z,yaw});lastSend=now;}
 }
 for(const p of remote.values()){p.mesh.userData.bar.scale.x=Math.max(.01,p.health/100);}
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
