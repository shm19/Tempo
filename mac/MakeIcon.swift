import AppKit

let size = CGFloat(1024)
let image = NSImage(size: NSSize(width: size, height: size))
image.lockFocus()
let inset = size * 0.1
let rect = NSRect(x: inset, y: inset, width: size - inset * 2, height: size - inset * 2)
NSColor(srgbRed: 0xF5 / 255, green: 0xF0 / 255, blue: 0xE6 / 255, alpha: 1).setFill()
NSBezierPath(roundedRect: rect, xRadius: rect.width * 0.225, yRadius: rect.width * 0.225).fill()
NSColor(srgbRed: 0xD8 / 255, green: 0xCF / 255, blue: 0xBE / 255, alpha: 1).setStroke()
let edge = NSBezierPath(roundedRect: rect.insetBy(dx: 3, dy: 3), xRadius: rect.width * 0.22, yRadius: rect.width * 0.22)
edge.lineWidth = 6
edge.stroke()
let base = NSFont.systemFont(ofSize: 560, weight: .regular)
let font = NSFont(descriptor: base.fontDescriptor.withDesign(.serif)!, size: 560)!
let ink = NSColor(srgbRed: 0x2B / 255, green: 0x26 / 255, blue: 0x20 / 255, alpha: 1)
let text = NSAttributedString(string: "T", attributes: [.font: font, .foregroundColor: ink])
let t = text.size()
text.draw(at: NSPoint(x: (size - t.width) / 2 - 40, y: (size - t.height) / 2 + 10))
NSColor(srgbRed: 0xC4 / 255, green: 0x5A / 255, blue: 0x3C / 255, alpha: 1).setFill()
let dot = CGFloat(96)
NSBezierPath(ovalIn: NSRect(x: (size + t.width) / 2 - 10, y: size * 0.30, width: dot, height: dot)).fill()
image.unlockFocus()
let rep = NSBitmapImageRep(data: image.tiffRepresentation!)!
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
