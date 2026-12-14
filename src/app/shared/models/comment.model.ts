/** A dated note in the Comments section. */
export interface CommentEntry {
  id: string;
  text: string;
  createdAt: Date;
  updatedAt?: Date;
}
