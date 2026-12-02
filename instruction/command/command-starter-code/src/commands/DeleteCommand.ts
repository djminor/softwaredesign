import { Command } from "../Command";
import { IDocument } from "../document/IDocument";

export class DeleteCommand implements Command {
  private document: IDocument;
  private pos: number;
  private count: number;
  private _deletedText: string | null = null;

  constructor(document: IDocument, pos: number, count: number) {
    this.document = document;
    this.pos = pos;
    this.count = count;
  }

  public get deletedText(): string | null {
    return this._deletedText;
  }

  public execute(): void {
    this._deletedText = this.document.delete(this.pos, this.count);
  }

  public undo(): void {
    if (this._deletedText !== null) {
      this.document.insert(this.pos, this._deletedText);
    }
  }
}
