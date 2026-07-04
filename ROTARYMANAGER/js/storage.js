'use strict';
window.RC = window.RC || {};

RC.Storage = {
  get: function(key) { try { return JSON.parse(localStorage.getItem(key)); } catch(e) { return null; } },
  set: function(key, data) { localStorage.setItem(key, JSON.stringify(data)); },
  getAll: function(key) { return this.get(key) || []; },
  getById: function(key, id) { return this.getAll(key).find(function(i){ return i.id===id; }) || null; },
  add: function(key, item) { var items=this.getAll(key); items.push(item); this.set(key,items); return item; },
  update: function(key, id, updates) {
    var items=this.getAll(key); var idx=items.findIndex(function(i){return i.id===id;});
    if(idx>-1){ items[idx]=Object.assign({},items[idx],updates,{updatedAt:new Date().toISOString()}); this.set(key,items); return items[idx]; }
    return null;
  },
  delete: function(key, id) { this.set(key, this.getAll(key).filter(function(i){return i.id!==id;})); },
  clear: function(key) { localStorage.removeItem(key); },
  clearAll: function() { Object.values(RC.CONFIG.STORAGE_KEYS).forEach(function(k){ localStorage.removeItem(k); }); },
  generateId: function() { return 'id_'+Date.now()+'_'+Math.random().toString(36).substr(2,9); },
  generateMemberNum: function() {
    var members=this.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var year=new Date().getFullYear().toString().substr(2);
    return 'RC'+year+String(members.length+1).padStart(3,'0');
  },
  generatePieceNum: function(prefix) {
    prefix=prefix||'ECR';
    var items=this.getAll(RC.CONFIG.STORAGE_KEYS.ecritures);
    var y=new Date().getFullYear();
    return prefix+'-'+y+'-'+String(items.length+1).padStart(4,'0');
  },
  parseCSV: function(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var lines = text.replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n').filter(function(l){ return l.trim(); });
    return lines.map(function(line) {
      var result=[], cur='', inQuote=false;
      for (var i=0; i<line.length; i++) {
        var c=line[i];
        if (c==='"') { if (inQuote && line[i+1]==='"') { cur+='"'; i++; } else inQuote=!inQuote; }
        else if (c===',' && !inQuote) { result.push(cur.trim()); cur=''; }
        else cur+=c;
      }
      result.push(cur.trim());
      return result;
    });
  },
  log: function(action, module, details) {
    try {
      var session=this.get(RC.CONFIG.STORAGE_KEYS.session);
      var log=this.getAll(RC.CONFIG.STORAGE_KEYS.activityLog);
      log.unshift({id:this.generateId(), date:new Date().toISOString(), user:session?session.username:'système', action:action, module:module, details:details||''});
      if(log.length>300) log=log.slice(0,300);
      this.set(RC.CONFIG.STORAGE_KEYS.activityLog, log);
    } catch(e){}
  }
};
