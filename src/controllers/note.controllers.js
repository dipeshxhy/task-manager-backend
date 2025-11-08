import { ApiResponse } from "../utils/api-response.js";

import ProjectNote from "../models/note.models.js";
import { ApiError } from "../utils/api-error.js";
import mongoose from "mongoose";

const getNotes = async (req, res) => {
  // get all notes
  const { projectId } = req.params;
  const notes = await ProjectNote.find({
    project: projectId,
  }).populate("createdBy", "username avatar fullname");
  if (!notes) {
    throw new ApiError(404, "No notes found for this project");
  }
  return res
    .status(200)
    .json(new ApiResponse(200, notes, "Notes fetched successfully"));
};

const getNoteById = async (req, res) => {
  // get note by id
  const { noteId } = req.params;
  const note = await ProjectNote.findById(noteId).populate(
    "createdBy",
    "username avatar fullname",
  );
  if (!note) {
    throw new ApiError(404, "Note not found");
  }
  return res
    .status(200)
    .json(new ApiResponse(200, note, "Note fetched successfully"));
};

const createNote = async (req, res) => {
  // create note
  const { projectId } = req.params;
  const { content } = req.body;
  const newNote = await ProjectNote.create({
    project: projectId,
    content,
    createdBy: req.user._id,
  });
  await ProjectNote.findById(newNote._id).populate(
    "createdBy",
    "username avatar fullname",
  );

  return res
    .status(201)
    .json(new ApiResponse(201, newNote, "Note created successfully"));
};

const updateNote = async (req, res) => {
  // update note
  const { noteId } = req.params;
  const { title, content } = req.body;
  const note = await ProjectNote.findById(noteId);
  if (!note) {
    throw new ApiError(404, "Note not found");
  }
  const updatedNote = await ProjectNote.findByIdAndUpdate(
    noteId,
    { title, content },
    { new: true },
  ).populate("createdBy", "username avatar fullname");
  return res
    .status(200)
    .json(new ApiResponse(200, updatedNote, "Note updated successfully"));
};

const deleteNote = async (req, res) => {
  // delete note
  const { noteId } = req.params;
  const note = await ProjectNote.findById(noteId);
  if (!note) {
    throw new ApiError(404, "Note not found");
  }
  await note.remove();
  return res
    .status(200)
    .json(new ApiResponse(200, null, "Note deleted successfully"));
};

export { createNote, deleteNote, getNoteById, getNotes, updateNote };
