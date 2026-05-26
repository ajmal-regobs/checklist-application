from fastapi import FastAPI, Depends, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional

from database import get_db, engine
from models import Base, Checklist, ChecklistItem

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Checklist App")
app.mount("/static", StaticFiles(directory="static"), name="static")


# --- Schemas ---

class ChecklistCreate(BaseModel):
    title: str

class ChecklistUpdate(BaseModel):
    title: str

class ItemCreate(BaseModel):
    text: str

class ItemUpdate(BaseModel):
    text: Optional[str] = None
    completed: Optional[bool] = None


# --- Checklist endpoints ---

@app.get("/api/checklists")
def list_checklists(db: Session = Depends(get_db)):
    checklists = db.query(Checklist).order_by(Checklist.created_at.desc()).all()
    return [
        {
            "id": c.id,
            "title": c.title,
            "created_at": c.created_at,
            "item_count": len(c.items),
            "completed_count": sum(1 for i in c.items if i.completed),
        }
        for c in checklists
    ]

@app.post("/api/checklists", status_code=201)
def create_checklist(body: ChecklistCreate, db: Session = Depends(get_db)):
    checklist = Checklist(title=body.title.strip())
    db.add(checklist)
    db.commit()
    db.refresh(checklist)
    return {"id": checklist.id, "title": checklist.title, "created_at": checklist.created_at}

@app.get("/api/checklists/{checklist_id}")
def get_checklist(checklist_id: int, db: Session = Depends(get_db)):
    checklist = db.query(Checklist).filter(Checklist.id == checklist_id).first()
    if not checklist:
        raise HTTPException(status_code=404, detail="Checklist not found")
    return {
        "id": checklist.id,
        "title": checklist.title,
        "created_at": checklist.created_at,
        "items": [
            {"id": i.id, "text": i.text, "completed": i.completed, "created_at": i.created_at}
            for i in checklist.items
        ],
    }

@app.put("/api/checklists/{checklist_id}")
def update_checklist(checklist_id: int, body: ChecklistUpdate, db: Session = Depends(get_db)):
    checklist = db.query(Checklist).filter(Checklist.id == checklist_id).first()
    if not checklist:
        raise HTTPException(status_code=404, detail="Checklist not found")
    checklist.title = body.title.strip()
    db.commit()
    return {"id": checklist.id, "title": checklist.title}

@app.delete("/api/checklists/{checklist_id}", status_code=204)
def delete_checklist(checklist_id: int, db: Session = Depends(get_db)):
    checklist = db.query(Checklist).filter(Checklist.id == checklist_id).first()
    if not checklist:
        raise HTTPException(status_code=404, detail="Checklist not found")
    db.delete(checklist)
    db.commit()


# --- Item endpoints ---

@app.post("/api/checklists/{checklist_id}/items", status_code=201)
def add_item(checklist_id: int, body: ItemCreate, db: Session = Depends(get_db)):
    checklist = db.query(Checklist).filter(Checklist.id == checklist_id).first()
    if not checklist:
        raise HTTPException(status_code=404, detail="Checklist not found")
    item = ChecklistItem(checklist_id=checklist_id, text=body.text.strip())
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"id": item.id, "text": item.text, "completed": item.completed, "created_at": item.created_at}

@app.patch("/api/checklists/{checklist_id}/items/{item_id}")
def update_item(checklist_id: int, item_id: int, body: ItemUpdate, db: Session = Depends(get_db)):
    item = db.query(ChecklistItem).filter(
        ChecklistItem.id == item_id, ChecklistItem.checklist_id == checklist_id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    if body.text is not None:
        item.text = body.text.strip()
    if body.completed is not None:
        item.completed = body.completed
    db.commit()
    return {"id": item.id, "text": item.text, "completed": item.completed}

@app.delete("/api/checklists/{checklist_id}/items/{item_id}", status_code=204)
def delete_item(checklist_id: int, item_id: int, db: Session = Depends(get_db)):
    item = db.query(ChecklistItem).filter(
        ChecklistItem.id == item_id, ChecklistItem.checklist_id == checklist_id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(item)
    db.commit()


# --- Health ---

@app.get("/health")
def health():
    return {"status": "ok"}


# --- Frontend ---

@app.get("/", response_class=HTMLResponse)
def index():
    with open("templates/index.html") as f:
        return f.read()
