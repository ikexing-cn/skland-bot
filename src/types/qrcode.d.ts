declare module 'qrcode' {
  const QRCode: {
    toBuffer: (
      text: string | QRCode.QRCodeSegment[],
      options?: QRCode.QRCodeToBufferOptions,
    ) => Promise<Buffer>
    toDataURL: (
      text: string | QRCode.QRCodeSegment[],
      options?: QRCode.QRCodeToDataURLOptions,
    ) => Promise<string>
    toString: (
      text: string | QRCode.QRCodeSegment[],
      options?: QRCode.QRCodeToStringOptions,
    ) => Promise<string>
  }

  namespace QRCode {
    interface QRCodeToBufferOptions {
      type?: 'png' | 'svg' | 'utf8'
      width?: number
      margin?: number
      color?: { dark?: string, light?: string }
      errorCorrectionLevel?: 'low' | 'medium' | 'quartile' | 'high'
    }
    interface QRCodeToDataURLOptions extends QRCodeToBufferOptions {}
    interface QRCodeToStringOptions extends QRCodeToBufferOptions {}
    interface QRCodeSegment {
      data: string
      mode?: 'numeric' | 'alphanumeric' | 'byte' | 'kanji'
    }
  }

  export = QRCode
}
