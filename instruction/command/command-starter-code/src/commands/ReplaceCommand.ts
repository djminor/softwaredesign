import { Command } from "../Command";
import { IDocument } from "../document/IDocument";

export class ReplaceCommand implements Command {
  private document: IDocument;
  private pos: number;
  private count: number;
  private replacement: string;
  private deletedText: string | null = null;

  constructor(
    document: IDocument,
    pos: number,
    count: number,
    replacement: string
  ) {
    this.document = document;
    this.pos = pos;
    this.count = count;
    this.replacement = replacement;
  }

  public execute(): void {
    this.deletedText = this.document.delete(this.pos, this.count);
    this.document.insert(this.pos, this.replacement);
  }

  public undo(): void {
    this.document.delete(this.pos, this.replacement.length);
    if (this.deletedText !== null) {
      this.document.insert(this.pos, this.deletedText);
    }
  }
}
