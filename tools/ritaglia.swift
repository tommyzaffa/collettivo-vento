import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers
let a=CommandLine.arguments
let ctx=CIContext()
// usage: cut in out maxdim [x y w h normalized crop, top-left origin]
var img=CIImage(contentsOf:URL(fileURLWithPath:a[1]),options:[.applyOrientationProperty:true])!
if a.count>=8 {
  let e=img.extent; let x=Double(a[4])!,y=Double(a[5])!,w=Double(a[6])!,h=Double(a[7])!
  let r=CGRect(x:e.width*x,y:e.height*(1-y-h),width:e.width*w,height:e.height*h)
  img=img.cropped(to:r).transformed(by:CGAffineTransform(translationX:-r.minX,y:-r.minY))
}
let m=Double(a[3])!; let s=min(1.0,m/max(img.extent.width,img.extent.height))
img=img.transformed(by:CGAffineTransform(scaleX:s,y:s))
let cg=ctx.createCGImage(img,from:img.extent.integral)!
let h=VNImageRequestHandler(cgImage:cg)
let r=VNGenerateForegroundInstanceMaskRequest()
do {
  try h.perform([r])
  guard let o=r.results?.first else { print("no subject",a[1]); exit(1) }
  let pb=try o.generateMaskedImage(ofInstances:o.allInstances,from:h,croppedToInstancesExtent:true)
  let out=CIImage(cvPixelBuffer:pb)
  let c=ctx.createCGImage(out,from:out.extent,format:.RGBA8,colorSpace:CGColorSpace(name:CGColorSpace.sRGB)!)!
  let d=CGImageDestinationCreateWithURL(URL(fileURLWithPath:a[2]) as CFURL,UTType.png.identifier as CFString,1,nil)!
  CGImageDestinationAddImage(d,c,nil); CGImageDestinationFinalize(d)
  print(a[2].split(separator:"/").last!,c.width,c.height,"istanze",o.allInstances.count)
} catch { print("ERR",error) }
