import { Command } from "../Command";
import { IDocument } from "../document/IDocument";

export class InsertCommand implements Command {
  private document: IDocument;
  private pos: number;
  private text: string;

  constructor(document: IDocument, pos: number, text: string) {
    this.document = document;
    this.pos = pos;
    this.text = text;
  }

  public execute(): void {
    this.document.insert(this.pos, this.text);
  }

  public undo(): void {
    this.document.delete(this.pos, this.text.length);
  }
}
