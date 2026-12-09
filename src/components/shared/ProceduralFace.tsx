import { useMemo } from 'react';
import { renderFaceSVG, type FACSState, type FaceParams, type FaceRenderOptions } from '../../core/FaceGeneratorSVG';

export function ProceduralFace({ params, facs, options, className }: { params: FaceParams | number; facs?: FACSState; options?: FaceRenderOptions; className?: string }) {
  const svg = useMemo(() => renderFaceSVG(params, facs, { ...options, className }), [params, facs, options?.viewAngleX, options?.lightingShadowAngle, options?.intensity]);
  return <div className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}
