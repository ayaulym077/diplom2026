import { EduAILoader } from './BrandLogo'

export default function AILoadingAnimation() {
  return (
    <div className="flex min-h-[220px] items-center justify-center p-8">
      <EduAILoader label="AI анализирует учебные данные" />
    </div>
  )
}
